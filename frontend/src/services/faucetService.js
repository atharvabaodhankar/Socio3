// Faucet service for gifting Polygon Amoy POL to new users
const FAUCET_API_URL = import.meta.env.VITE_FAUCET_API_URL || 'https://sepolia-faucet-service.vercel.app/api/faucet';
const MASTER_PASSWORD = import.meta.env.VITE_FAUCET_MASTER_PASSWORD;

export const requestTestPOLAdmin = async (address) => {
  try {
    console.log(`[Faucet] Requesting test POL for new user: ${address}`);
    
    const response = await fetch(FAUCET_API_URL, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json' 
      },
      body: JSON.stringify({ 
        address,
        network: 'polygon',
        masterPassword: MASTER_PASSWORD
      })
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Faucet request failed');
    }

    console.log('[Faucet] Success:', data);
    return {
      success: true,
      transactionHash: data.transactionHash,
      amount: data.amount,
      explorerUrl: data.explorerUrl,
      message: data.message,
      currency: data.currency
    };
  } catch (error) {
    console.error('[Faucet] Error:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
};

export const checkFaucetStatus = async () => {
  try {
    const response = await fetch('https://sepolia-faucet-service.vercel.app/api/status');
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('[Faucet] Status check failed:', error);
    return null;
  }
};

// Check if user needs POL (balance < 0.01 POL)
export const checkUserNeedsPOL = async (provider, address) => {
  try {
    const balance = await provider.getBalance(address);
    const balanceInEth = parseFloat(balance.toString()) / 1e18;
    
    console.log(`[Faucet] User balance: ${balanceInEth} POL`);
    
    // If balance is less than 0.01 POL, user needs funding
    return balanceInEth < 0.01;
  } catch (error) {
    console.error('[Faucet] Balance check failed:', error);
    return true; // Assume they need POL if check fails
  }
};