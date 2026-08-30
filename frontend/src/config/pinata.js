import imageCompression from 'browser-image-compression';

// Pinata configuration for IPFS uploads
export const PINATA_CONFIG = {
  apiKey: import.meta.env.VITE_PINATA_API_KEY,
  apiSecret: import.meta.env.VITE_PINATA_API_SECRET,
  jwt: import.meta.env.VITE_PINATA_JWT
};

export const uploadMetadataToPinata = async (imageHash, caption = '') => {
  try {
    const postMetadata = {
      name: `Socio3 Post - ${Date.now()}`,
      description: caption,
      image: `ipfs://${imageHash}`,
      imageUrl: getIPFSUrl(imageHash),
      caption: caption,
      timestamp: Date.now(),
      app: 'socio3'
    };

    const metadataBlob = new Blob([JSON.stringify(postMetadata, null, 2)], {
      type: 'application/json'
    });

    const metadataFormData = new FormData();
    metadataFormData.append('file', metadataBlob, 'metadata.json');

    const metadataMetadata = JSON.stringify({
      name: `socio3-metadata-${Date.now()}`,
      keyvalues: {
        app: 'socio3',
        type: 'metadata',
        timestamp: Date.now().toString()
      }
    });
    metadataFormData.append('pinataMetadata', metadataMetadata);

    const options = JSON.stringify({
      cidVersion: 0,
    });
    metadataFormData.append('pinataOptions', options);

    const metadataResponse = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: {
        'pinata_api_key': PINATA_CONFIG.apiKey,
        'pinata_secret_api_key': PINATA_CONFIG.apiSecret
      },
      body: metadataFormData
    });

    if (!metadataResponse.ok) {
      throw new Error(`HTTP error! status: ${metadataResponse.status}`);
    }

    const metadataResult = await metadataResponse.json();
    return {
      success: true,
      ipfsHash: metadataResult.IpfsHash,
      imageHash: imageHash,
      metadata: postMetadata
    };
  } catch (error) {
    console.error('Error uploading metadata to Pinata:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

export const uploadToPinata = async (file, caption = '') => {
  try {
    let fileToUpload = file;

    // Compress image if applicable
    if (file.type && file.type.startsWith('image/')) {
      const options = {
        maxSizeMB: 1, // Max file size in MB
        maxWidthOrHeight: 1920,
        useWebWorker: true,
      };
      try {
        console.log(`[Upload] Original size: ${(file.size / 1024 / 1024).toFixed(2)} MB`);
        fileToUpload = await imageCompression(file, options);
        console.log(`[Upload] Compressed size: ${(fileToUpload.size / 1024 / 1024).toFixed(2)} MB`);
      } catch (error) {
        console.warn('Image compression failed, falling back to original file:', error);
      }
    }

    // First upload the image file
    const imageFormData = new FormData();
    imageFormData.append('file', fileToUpload);

    const imageMetadata = JSON.stringify({
      name: `socio3-image-${Date.now()}`,
      keyvalues: {
        app: 'socio3',
        type: 'image',
        timestamp: Date.now().toString()
      }
    });
    imageFormData.append('pinataMetadata', imageMetadata);

    const options = JSON.stringify({
      cidVersion: 0,
    });
    imageFormData.append('pinataOptions', options);

    const imageResponse = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: {
        'pinata_api_key': PINATA_CONFIG.apiKey,
        'pinata_secret_api_key': PINATA_CONFIG.apiSecret
      },
      body: imageFormData
    });

    if (!imageResponse.ok) {
      throw new Error(`HTTP error! status: ${imageResponse.status}`);
    }

    const imageResult = await imageResponse.json();
    
    // Upload metadata JSON
    return await uploadMetadataToPinata(imageResult.IpfsHash, caption);
  } catch (error) {
    console.error('Error uploading to Pinata:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

export const unpinFile = async (hash) => {
  try {
    const response = await fetch(`https://api.pinata.cloud/pinning/unpin/${hash}`, {
      method: 'DELETE',
      headers: {
        'pinata_api_key': PINATA_CONFIG.apiKey,
        'pinata_secret_api_key': PINATA_CONFIG.apiSecret
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to unpin file: ${response.status}`);
    }
    
    return true;
  } catch (error) {
    console.error('Error unpinning file:', error);
    return false;
  }
};

// Function to fetch metadata from IPFS
export const fetchPostMetadata = async (metadataHash) => {
  if (!metadataHash) return null;

  // SERVER_URL is the backend address
  // Dev:  http://localhost:3001  (set in frontend/.env as VITE_SERVER_URL)
  // Prod: https://your-backend.up.railway.app
  const serverUrl = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

  try {
    const response = await fetch(
      `${serverUrl}/api/ipfs/${encodeURIComponent(metadataHash)}`,
      { signal: AbortSignal.timeout(12000) }
    );

    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`);
    }

    const metadata = await response.json();

    // Log cache status in development
    if (import.meta.env.DEV) {
      const status = metadata.cached ? 'HIT' : 'MISS';
      console.debug(`[IPFS Cache] ${status} — ${metadataHash.slice(0, 12)}...`);
    }

    return metadata;

  } catch (err) {
    console.warn('[fetchPostMetadata] Backend unavailable, falling back to direct IPFS:', err.message);

    // Graceful degradation — if backend is down, hit IPFS directly
    // Page still works, just without the cache
    try {
      const directResponse = await fetchFromIPFS(metadataHash);
      if (!directResponse.ok) throw new Error(`IPFS returned ${directResponse.status}`);

      const contentType = directResponse.headers.get('content-type') || '';
      if (contentType.startsWith('image/')) {
        return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };
      }

      const text = await directResponse.text();
      if (text.trim().startsWith('{')) {
        return { ...JSON.parse(text), isDirectImage: false };
      }

      return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };

    } catch (fallbackErr) {
      console.error('[fetchPostMetadata] Direct IPFS also failed:', fallbackErr.message);
      return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };
    }
  }
};

export const getIPFSUrl = (hash, width = null) => {
  // Use Pinata gateway for better reliability
  const gatewayUrl = import.meta.env.VITE_PINATA_GATEWAY_URL;
  const gatewayToken = import.meta.env.VITE_PINATA_GATEWAY_TOKEN;
  
  if (gatewayUrl && gatewayToken) {
    // Ensure the gateway URL has the protocol and add gateway token
    const fullGatewayUrl = gatewayUrl.startsWith('http') ? gatewayUrl : `https://${gatewayUrl}`;
    let url = `${fullGatewayUrl}/ipfs/${hash}?pinataGatewayToken=${gatewayToken}`;
    if (width) {
      url += `&img-width=${width}&img-height=${width}&img-fit=crop&img-quality=80`;
    }
    return url;
  }
  // Fallback to public gateway
  return `https://ipfs.io/ipfs/${hash}`;
};

// Helper function to fetch from IPFS with authentication
export const fetchFromIPFS = async (hash) => {
  const gatewayUrl = import.meta.env.VITE_PINATA_GATEWAY_URL;
  const gatewayToken = import.meta.env.VITE_PINATA_GATEWAY_TOKEN;
  
  if (gatewayUrl && gatewayToken) {
    // Use authenticated Pinata gateway with query parameter
    const fullGatewayUrl = gatewayUrl.startsWith('http') ? gatewayUrl : `https://${gatewayUrl}`;
    const url = `${fullGatewayUrl}/ipfs/${hash}?pinataGatewayToken=${gatewayToken}`;
    
    try {
      const response = await fetch(url);
      if (response.ok) {
        return response;
      }
    } catch (error) {
      console.warn('Pinata gateway failed, falling back to public gateway:', error);
    }
  }
  
  // Fallback to public gateway
  const publicUrl = `https://ipfs.io/ipfs/${hash}`;
  return fetch(publicUrl);
};