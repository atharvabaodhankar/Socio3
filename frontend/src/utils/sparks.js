// Sparks are an off-chain credit: 100 Sparks = ₹50.
export const INR_PER_SPARK = 0.5;

export const sparksToInr = (sparks) => (Number(sparks) || 0) * INR_PER_SPARK;

// "₹50" for whole rupees, "₹12.50" otherwise.
export const formatInr = (amount) => {
  const value = Number(amount) || 0;
  const decimals = Number.isInteger(value) ? 0 : 2;
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
};
