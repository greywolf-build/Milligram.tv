# Milligram Platform Whitepaper

**Version 1.0 — March 2026**

---

## Table of Contents

1. [Abstract](#1-abstract)
2. [Introduction](#2-introduction)
3. [Token Definitions](#3-token-definitions)
4. [Gold Vault Mechanics](#4-gold-vault-mechanics)
5. [Exchange Mechanics](#5-exchange-mechanics)
6. [Fee & Burn Model](#6-fee--burn-model)
7. [Governance & Guardian](#7-governance--guardian)
8. [Security](#8-security)
9. [Smart Contract Architecture](#9-smart-contract-architecture)
10. [Roadmap](#10-roadmap)
11. [Disclaimer](#11-disclaimer)

---

## 1. Abstract

Milligram (milligram.tv) is a decentralized platform on Ethereum that brings gold to the blockchain at milligram-scale resolution. By bridging tokenized physical gold (PAXG) into Milligram (MG) tokens — where 1 PAXG equals 31,103.5 MG — the platform enables micro-denomination gold ownership, trading, and settlement. A companion governance token, Milligram TV (MGTV), introduces a deflationary burn mechanism that rewards long-term participants with a 10x fee reduction on all vault and exchange operations. Together, the Gold Vault, on-chain order book exchange, and dual-token economics create a complete system for accessible, transparent, and fee-efficient gold-backed digital assets.

---

## 2. Introduction

### The Problem

Gold has been a store of value for millennia, yet access to fractional gold ownership remains limited. Traditional gold markets impose high minimums, custodial friction, and opaque fee structures. Even tokenized gold products like PAXG, while a significant step forward, still denominate in troy ounces — a unit too large for everyday micro-transactions or fine-grained portfolio allocation.

### The Solution

Milligram solves this by converting tokenized troy ounces into milligram-denominated units on Ethereum. One troy ounce of gold equals exactly 31,103.5 milligrams — a physical constant that anchors the MG token's conversion rate. Users deposit PAXG into the Gold Vault to mint MG tokens, trade them on an on-chain order book exchange, and redeem them back to PAXG at any time. The platform's dual fee tier — full rate and discounted rate via MGTV burning — aligns incentives between active traders, long-term holders, and the health of the ecosystem.

---

## 3. Token Definitions

### MG — Milligram

| Property | Value |
|----------|-------|
| **Name** | Milligram |
| **Symbol** | MG |
| **Decimals** | 18 |
| **Total Supply** | 10,000,000,000 (10 billion) |
| **Purpose** | Milligram-denominated gold unit |
| **Initial Distribution** | Entire supply transferred to GoldVault at deployment |

MG is the platform's core asset. Each MG token represents one milligram of gold, backed by PAXG locked in the Gold Vault. MG tokens enter circulation only through the vault's mint function and can be returned via redemption.

### MGTV — Milligram TV

| Property | Value |
|----------|-------|
| **Name** | Milligram TV |
| **Symbol** | MGTV |
| **Decimals** | 18 |
| **Total Supply** | 1,000,000 (initial, deflationary) |
| **Purpose** | Governance & fee discount token |

MGTV is the platform's governance and utility token. Holding MGTV grants access to discounted fee rates across the vault and exchange. MGTV is burned on each discounted transaction, making it permanently deflationary — every use reduces the circulating supply.

### PAXG — Pax Gold (External)

| Property | Value |
|----------|-------|
| **Name** | Pax Gold |
| **Symbol** | PAXG |
| **Decimals** | 18 |
| **Mainnet Address** | `0x45804880De22913dAFE09f4980848ECE6EcbAf78` |
| **Purpose** | Tokenized physical gold (1 PAXG = 1 troy oz) |

PAXG is an existing ERC-20 token backed 1:1 by physical gold bars held in Brink's vaults. It serves as the collateral layer for the Milligram platform.

### USDT — Tether USD (External)

| Property | Value |
|----------|-------|
| **Name** | Tether USD |
| **Symbol** | USDT |
| **Decimals** | 18 |
| **Mainnet Address** | `0xdAC17F958D2ee523a2206206994597C13D831ec7` |
| **Purpose** | USD-pegged stablecoin for trading pairs |

USDT is used as a quote currency on the exchange, allowing MG to be priced and traded against a stable US dollar reference.

---

## 4. Gold Vault Mechanics

The Gold Vault is the gateway between PAXG and MG. It holds the platform's entire MG supply at deployment and releases MG only through minting. Conversely, it accepts MG back during redemption and returns the equivalent PAXG.

### Conversion Rate

The conversion between PAXG and MG is anchored to a physical constant:

```
1 troy ounce = 31,103.5 milligrams
1 PAXG = 31,103.5 MG
```

On-chain, this is represented as:

```
MG_PER_PAXG_X10 = 311035
FEE_DENOMINATOR  = 100000
```

### Minting (PAXG → MG)

A user deposits PAXG into the vault and receives MG in return, minus a fee.

**Formula:**

```
mgAmount  = (paxgAmount × 311035) / 10
feeAmount = (mgAmount × feeRate) / 100000
mgToUser  = mgAmount − feeAmount
```

**Flow:**

1. User approves the vault to spend their PAXG
2. User calls `mint(paxgAmount, useMgtv)`
3. Vault calculates the MG equivalent
4. Fee is deducted (full or discounted rate — see Section 6)
5. If `useMgtv = true`, MGTV is burned from the user's balance
6. PAXG transfers from user to vault
7. MG (minus fee) transfers from vault to user
8. Fee in MG transfers from vault to treasury

**Example — Minting 1 PAXG (full fee):**

```
mgAmount  = (1 × 311035) / 10 = 31,103.5 MG
feeAmount = (31,103.5 × 3690) / 100000 = 1,147.72 MG
mgToUser  = 31,103.5 − 1,147.72 = 29,955.78 MG
```

### Redemption (MG → PAXG)

A user returns MG to the vault and receives PAXG in return, minus a fee.

**Formula:**

```
paxgAmount  = (mgAmount × 10) / 311035
feeAmount   = (paxgAmount × feeRate) / 100000
paxgToUser  = paxgAmount − feeAmount
```

**Flow:**

1. User approves the vault to spend their MG
2. User calls `redeem(mgAmount, useMgtv)`
3. Vault calculates the PAXG equivalent (must be > 0)
4. Fee is deducted (full or discounted rate)
5. If `useMgtv = true`, MGTV is burned from the user's balance
6. MG transfers from user to vault
7. PAXG (minus fee) transfers from vault to user
8. Fee in PAXG transfers from vault to treasury

**Example — Redeeming 31,103.5 MG (discounted fee):**

```
paxgAmount  = (31,103.5 × 10) / 311035 = 1.0 PAXG
feeAmount   = (1.0 × 369) / 100000 = 0.00369 PAXG
paxgToUser  = 1.0 − 0.00369 = 0.99631 PAXG
mgtvBurned  = (31,103.5 × 100) / 100000 = 31.1035 MGTV
```

---

## 5. Exchange Mechanics

The Milligram Exchange is an on-chain limit order book that enables peer-to-peer trading of any deposited token pair (e.g., MG/USDT, MG/PAXG). It uses an internal ledger for balance tracking, ensuring atomic settlement of all trades.

### Deposit & Withdraw

Before trading, users deposit tokens into the exchange's internal ledger. Withdrawals return tokens to the user's wallet.

**Deposit:**

```
depositToken(tokenAddress, amount)
```

1. User approves the exchange to spend their tokens
2. Tokens transfer from user to exchange contract
3. Internal balance is credited: `tokens[token][user] += amount`

**Withdraw:**

```
withdrawToken(tokenAddress, amount)
```

1. Internal balance is debited first (CEI pattern): `tokens[token][user] -= amount`
2. Tokens transfer from exchange contract to user

### Order Lifecycle

#### Making an Order

```
makeOrder(tokenGet, amountGet, tokenGive, amountGive)
```

A maker specifies what token they want (`tokenGet`), how much they want (`amountGet`), what token they're offering (`tokenGive`), and how much they're offering (`amountGive`). The ratio between `amountGet` and `amountGive` defines the order's price.

**Validations:**
- Both amounts must be greater than zero
- `tokenGet` and `tokenGive` must be different tokens
- Maker must have sufficient `tokenGive` balance on the exchange

#### Cancelling an Order

```
cancelOrder(orderId)
```

Only the order creator can cancel. Cancelled orders cannot be filled or cancelled again.

#### Filling an Order

```
fillOrder(orderId)
```

Any user (the "filler") can fill an open order. The filler provides the `tokenGet` amount requested by the maker, plus a fee. In return, the filler receives the `tokenGive` amount offered by the maker.

**Key design decision:** The order filler pays all fees. The order maker receives their full requested amount with no fee deduction.

**Balance updates (atomic):**

```
Filler's tokenGet  -= (amountGet + feeAmount)   // pays trade + fee
Maker's tokenGet   += amountGet                  // receives full amount
Treasury's tokenGet += feeAmount                 // collects fee
Maker's tokenGive  -= amountGive                 // gives offered tokens
Filler's tokenGive += amountGive                 // receives offered tokens
```

---

## 6. Fee & Burn Model

The platform employs a dual-tier fee structure across both the Gold Vault and the Exchange. Users who hold and burn MGTV receive a 10x fee discount, creating a powerful incentive loop that rewards participation while making MGTV permanently deflationary.

### Fee Rates

| Parameter | Value | Percentage |
|-----------|-------|------------|
| `fullFeeRate` | 3,690 | 3.69% |
| `discountFeeRate` | 369 | 0.369% |
| `mgtvBurnRate` | 100 | 0.1% |
| `FEE_DENOMINATOR` | 100,000 | — |

### Full Fee (3.69%)

Applied when the user does not burn MGTV:

```
feeAmount = (transactionAmount × 3690) / 100000
```

### Discounted Fee (0.369%)

Applied when the user opts to burn MGTV:

```
feeAmount  = (transactionAmount × 369) / 100000
mgtvBurned = (transactionAmount × 100) / 100000
```

The discount requires the user to hold sufficient MGTV and to have approved the contract to burn it. The MGTV burned is **permanently destroyed** — removed from the user's balance and from the token's total supply.

### MGTV Burn Mechanics

**In the Gold Vault:**
- User calls `mint()` or `redeem()` with `useMgtv = true`
- Vault calls `mgtvToken.burnFrom(user, burnAmount)`
- User must have pre-approved the vault to spend their MGTV

**On the Exchange:**
- When a filler calls `fillOrder()`, the exchange checks the filler's deposited MGTV balance
- If `tokens[mgtv][filler] >= burnAmount`, the discount path is taken automatically
- The exchange debits the filler's internal MGTV balance and calls `mgtvToken.burn(burnAmount)`
- If insufficient MGTV is deposited, the full fee rate applies instead

### Deflationary Pressure

Every discounted transaction permanently removes MGTV from circulation. With an initial supply of 1,000,000 MGTV and a burn rate of 0.1% per transaction, sustained platform usage creates compounding scarcity. As MGTV supply decreases:

- Remaining MGTV becomes more valuable
- Fee discount access becomes more exclusive
- Holders face a strategic choice between burning for immediate savings and holding for future value

This mechanism aligns short-term utility (fee savings) with long-term value accrual.

---

## 7. Governance & Guardian

The platform uses a Guardian model for administrative control. The Guardian is a designated Ethereum address with authority over configurable protocol parameters.

### Guardian Capabilities

| Contract | Function | Description |
|----------|----------|-------------|
| GoldVault | `setMgtvBurnRate(uint256)` | Update the MGTV burn rate |
| Exchange | `setFeeAccount(address)` | Change the treasury/fee account |
| Exchange | `setMgtvBurnRate(uint256)` | Update the MGTV burn rate |
| Exchange | `transferGuardian(address)` | Transfer guardian role to a new address |

### Access Control

All guardian functions are protected by the `onlyGuardian` modifier:

```solidity
modifier onlyGuardian() {
    require(msg.sender == guardian, "Only guardian");
    _;
}
```

### Design Considerations

- The Guardian is set at deployment and cannot be renounced
- On the Exchange, the guardian role can be transferred to a new address (including a multisig or DAO contract)
- On the Gold Vault, the guardian is fixed to the deployment address
- Fee rates (`fullFeeRate` and `discountFeeRate`) are immutable after deployment — only the burn rate is adjustable
- Constructor-level validation ensures fees cannot exceed 10% and the discount rate cannot exceed the full rate

---

## 8. Security

### ReentrancyGuard

Both `GoldVault.sol` and `Exchange.sol` inherit OpenZeppelin's `ReentrancyGuard` contract. All external-facing functions that transfer tokens or modify balances use the `nonReentrant` modifier, preventing nested calls from exploiting intermediate state.

### Checks-Effects-Interactions (CEI) Pattern

All state-modifying functions follow the CEI pattern:

1. **Checks** — Validate inputs, balances, and permissions
2. **Effects** — Update contract state (balances, flags, counters)
3. **Interactions** — Perform external calls (token transfers) last

Notable examples:
- `Exchange.withdrawToken()` debits the user's internal balance before calling `token.transfer()`
- `Exchange.fillOrder()` marks the order as filled (`orderFilled[id] = true`) before executing `_trade()`
- `GoldVault.mint()` and `redeem()` calculate all values before any external token transfers

### Reentrancy Test Coverage

The test suite includes a dedicated `ReentrantToken` contract (`contracts/test/ReentrantToken.sol`) that simulates a malicious token attempting to re-enter the exchange during a transfer. Tests verify that the `nonReentrant` guard correctly reverts these attacks.

### Integer Arithmetic

All financial calculations use Solidity's native `uint256` integer arithmetic. There is no floating-point math anywhere in the contracts. Precision is maintained through scaled constants:

```
MG_PER_PAXG_X10 = 311035  (31,103.5 × 10 to avoid decimals)
FEE_DENOMINATOR  = 100000  (allows precision to 0.001%)
```

Division-last ordering minimizes rounding loss. Solidity 0.8.0+ provides built-in overflow and underflow protection, eliminating the need for SafeMath.

### Input Validation

- Zero-amount checks on all user-facing operations
- Zero-address checks on all constructor parameters
- Fee rate caps enforced at deployment (max 10%)
- Discount rate must be less than or equal to full rate
- Redemption requires non-zero PAXG output (prevents dust-to-zero rounding)

---

## 9. Smart Contract Architecture

### Token.sol

A standard ERC-20 implementation with burn capabilities.

**Key features:**
- Constructor accepts name, symbol, and supply (automatically scaled to 18 decimals)
- Standard `transfer`, `approve`, `transferFrom` functions
- `burn(amount)` — burns tokens from caller's balance
- `burnFrom(address, amount)` — burns tokens from another account (requires allowance)
- Emits standard `Transfer` and `Approval` events

All four platform tokens (PAXG, USDT, MG, MGTV) are deployed from this same contract.

### GoldVault.sol

The mint/redeem engine for converting between PAXG and MG.

**Key features:**
- Holds entire MG supply; distributes via `mint()`
- Accepts MG returns via `redeem()`
- Dual fee tier with MGTV burn discount
- `totalPaxgLocked()` — view function for vault's PAXG balance
- `getMgAmount()` / `getPaxgAmount()` — view functions for conversion calculations
- Guardian-controlled burn rate

### Exchange.sol

An on-chain limit order book with internal balance ledger.

**Key features:**
- `depositToken()` / `withdrawToken()` — manage exchange balances
- `makeOrder()` / `cancelOrder()` / `fillOrder()` — full order lifecycle
- Filler-pays-fee model with automatic MGTV discount detection
- Guardian-controlled fee account, burn rate, and guardian transfer
- Order tracking via `orderCount`, `orderCancelled`, and `orderFilled` mappings

### Deployment Flow

1. Deploy MGTV token (1,000,000 supply)
2. Deploy MG token (10,000,000,000 supply)
3. Deploy GoldVault with PAXG, MG, MGTV references and initial burn rate (100)
4. Transfer entire MG supply to GoldVault
5. Deploy Exchange with fee rates (3690/369), MGTV reference, burn rate (100), and guardian address

On mainnet, PAXG and USDT reference their canonical Ethereum addresses. On testnet, mock tokens are deployed for development.

---

## 10. Roadmap

### Phase 1 — Sepolia Testnet (Current)

- Full contract deployment on Sepolia
- Frontend application for vault minting/redemption and exchange trading
- Community testing and feedback
- Security review and audit preparation

### Phase 2 — Ethereum Mainnet

- Mainnet deployment with canonical PAXG and USDT integration
- Guardian assignment to secure operational wallet or multisig
- Treasury activation for fee collection

### Future Considerations

- Migration of guardian role to a decentralized governance structure (DAO or multisig)
- Additional trading pairs and token integrations
- Layer 2 deployment for reduced gas costs
- Advanced order types (partial fills, stop-loss)
- Formal third-party security audit

---

## 11. Disclaimer

This whitepaper is provided for informational purposes only and does not constitute financial, investment, legal, or tax advice. The Milligram platform and its associated tokens (MG, MGTV) are experimental software deployed on the Ethereum blockchain.

**Risks include but are not limited to:**

- **Smart contract risk** — Despite security measures, undiscovered vulnerabilities may exist in the contracts
- **Market risk** — Token values may fluctuate significantly and may lose all value
- **Regulatory risk** — The legal status of digital assets varies by jurisdiction and may change
- **Counterparty risk** — The platform relies on external tokens (PAXG, USDT) whose backing and availability are outside the platform's control
- **Liquidity risk** — Sufficient liquidity on the exchange is not guaranteed
- **Technology risk** — Ethereum network congestion, forks, or protocol changes may impact platform operations

No representation or warranty is made regarding the accuracy, completeness, or reliability of this document. Users should conduct their own research and consult qualified professionals before interacting with the platform. Participation is at the user's own risk.

The Milligram team reserves the right to update this whitepaper as the platform evolves.

---

*milligram.tv — Gold at milligram scale.*
