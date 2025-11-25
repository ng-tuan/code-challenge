/**
 * Closed-form solution using the arithmetic series formula.
 * Runs in O(1) time and uses constant space.
 */
var sum_to_n_a = function (n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error("n must be a non-negative integer");
  }
  return (n * (n + 1)) / 2;
};

/**
 * Iterative approach using a simple for loop.
 * Runs in O(n) time with constant space.
 */
var sum_to_n_b = function (n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error("n must be a non-negative integer");
  }
  let sum = 0;
  for (let i = 1; i <= n; i += 1) {
    sum += i;
  }
  return sum;
};

/**
 * Recursive divide-and-conquer using pairwise sums.
 * Splits the problem in half to reduce recursion depth to O(log n).
 */
var sum_to_n_c = function (n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error("n must be a non-negative integer");
  }

  const helper = (low, high) => {
    if (low > high) return 0;
    if (low === high) return low;
    const mid = Math.floor((low + high) / 2);
    return helper(low, mid) + helper(mid + 1, high);
  };

  return helper(1, n);
};
