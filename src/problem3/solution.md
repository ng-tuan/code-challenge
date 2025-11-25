# Problem 3 — Messy React Analysis

## Inefficiencies & Anti-patterns

1. **Volatile helper definition**  
   `getPriority` is re-created on every render, breaking referential equality for hooks that might depend on it and doing unnecessary work. Move it outside the component or memoise it.

2. **Broken filter logic**  
   The filter references `lhsPriority` (undefined) and returns `true` for balances with `amount <= 0`, effectively filtering *out* valid balances while keeping empty ones. It also never checks `blockchain` priority properly.

3. **Unused derived data**  
   `formattedBalances` is computed but never used; all rendering works off `sortedBalances`, meaning formatting logic is duplicated (and currently broken).

4. **Type mismatch / missing fields**  
   `WalletBalance` lacks the `blockchain` property although the code accesses `balance.blockchain`, leading to TypeScript errors or implicit `any` usage.

5. **Incorrect dependency array**  
   `useMemo` depends on `[balances, prices]`, but the computation only uses `balances`. Every price update forces a re-sort unnecessarily.

6. **Inconsistent data vs. render assumptions**  
   `rows` treats each entry as `FormattedWalletBalance` even though `sortedBalances` only contains `WalletBalance`, so `balance.formatted` is `undefined`.

7. **Expensive duplicate priority lookups**  
   `getPriority` is called repeatedly inside `sort` and `filter`, recalculating the same results rather than caching.

8. **Index keys in lists**  
   Using `key={index}` causes unstable reconciliation when balances reorder. Use a stable identifier (e.g., `currency` + `blockchain`).

9. **Missing guards for price lookup**  
   `prices[balance.currency]` can be `undefined`, leading to `NaN` USD values. Provide a default (e.g., `?? 0`).

10. **Formatting precision loss**  
    `balance.amount.toFixed()` defaults to zero decimals and returns a string representing an integer, discarding fractional tokens. Specify an appropriate precision.

## Refactored Implementation

```tsx
interface WalletBalance {
  currency: string;
  blockchain: string;
  amount: number;
}

interface FormattedWalletBalance extends WalletBalance {
  formatted: string;
}

interface Props extends BoxProps {}

const PRIORITY: Record<string, number> = {
  Osmosis: 100,
  Ethereum: 50,
  Arbitrum: 30,
  Zilliqa: 20,
  Neo: 20,
};

const getPriority = (blockchain: string) => PRIORITY[blockchain] ?? -99;

const WalletPage: React.FC<Props> = ({ children, ...rest }) => {
  const balances = useWalletBalances();
  const prices = usePrices();

  const sortedBalances = useMemo<FormattedWalletBalance[]>(() => {
    return balances
      .filter(
        (balance) => balance.amount > 0 && getPriority(balance.blockchain) > 0
      )
      .sort(
        (lhs, rhs) => getPriority(rhs.blockchain) - getPriority(lhs.blockchain)
      )
      .map((balance) => ({
        ...balance,
        formatted: balance.amount.toFixed(2),
      }));
  }, [balances]);

  return (
    <div {...rest}>
      {sortedBalances.map((balance) => {
        const usdValue = (prices[balance.currency] ?? 0) * balance.amount;
        return (
          <WalletRow
            className={classes.row}
            key={`${balance.blockchain}-${balance.currency}`}
            amount={balance.amount}
            usdValue={usdValue}
            formattedAmount={balance.formatted}
          />
        );
      })}
    </div>
  );
};
```

**Key fixes**

- Stable helper definitions and explicit priority map.
- Correct filtering of zero / unsupported balances.
- Memo depends only on `balances`; formatting happens inside the memo to avoid recomputation.
- Type interfaces align with actual data fields, so render logic can trust `formatted`.
- Stable keys, guarded price lookup, and explicit decimal formatting.

