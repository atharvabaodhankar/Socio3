// frontend/src/services/faucetService.js
// Faucet service — calls the backend, which holds the master password.
// MASTER_PASSWORD is no longer referenced here at all.

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export const requestTestPOLAdmin = async (address) => {
  try {
    console.log(`[Faucet] Requesting test POL for: ${address}`);

    const response = await fetch(`${SERVER_URL}/api/faucet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address })
      // No password here — backend adds it server-side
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
    return { success: false, error: error.message };
  }
};

export const checkFaucetStatus = async () => {
  try {
    const response = await fetch(`${SERVER_URL}/api/faucet/status`);
    return await response.json();
  } catch (error) {
    console.error('[Faucet] Status check failed:', error);
    return null;
  }
};

// Check if user needs POL (balance < 0.01 POL)
// This stays in the frontend — it only reads balance, no secret needed
export const checkUserNeedsPOL = async (provider, address) => {
  try {
    const balance = await provider.getBalance(address);
    const balanceInEth = parseFloat(balance.toString()) / 1e18;
    console.log(`[Faucet] User balance: ${balanceInEth} POL`);
    return balanceInEth < 0.01;
  } catch (error) {
    console.error('[Faucet] Balance check failed:', error);
    return true;
  }
};