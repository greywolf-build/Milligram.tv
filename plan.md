# WalletConnect Integration Plan — milligram.tv

## Goal
Desktop: keep existing MetaMask injection (`window.ethereum`).
Mobile: use WalletConnect (via @reown/appkit) to deep-link into MetaMask mobile app.
Only MetaMask shown as a wallet option.

## Problem
Currently `window.ethereum` is used everywhere. On mobile browsers, `window.ethereum` doesn't exist (unless inside MetaMask's built-in browser), so the app can't connect at all. WalletConnect solves this by creating a relay between the mobile browser and the MetaMask mobile app.

## Dependencies to Install
- `@reown/appkit` — modal UI + WalletConnect protocol
- `@reown/appkit-adapter-ethers5` — ethers v5 adapter (matches our ethers 5.8.0)

## Files to Change

### 1. `src/contexts/WalletContext.js` (NEW)
- Create AppKit configuration
- Project ID: `364c6ebcf476e302fbbb348a8432255e`
- Networks: Ethereum mainnet + Sepolia
- Metadata: milligram.tv name/description/icon
- EthersAdapter initialization
- Export config for AppKitProvider

### 2. `src/index.js`
- Wrap `<App />` with `<AppKitProvider>` (same pattern as Finema)

### 3. `src/store/interactions.js`
- `loadProvider()`: if `window.ethereum` exists, use it. Otherwise, use a public JSON-RPC fallback (read-only data loading on mobile before connection)
- `loadAccount()`: accept an optional provider override (for WalletConnect provider)
- Add event cleanup support

### 4. `src/components/Navbar.js`
- Import `useAppKit` hook
- Connect button: call `openWalletModal()` which handles both desktop MetaMask and mobile WalletConnect automatically
- AppKit auto-detects: on desktop it prompts MetaMask extension, on mobile it deep-links to MetaMask app

### 5. `src/components/App.js`
- Use `useAppKitAccount()` and `useAppKitProvider()` hooks to detect connection
- When WalletConnect connects: create a new Web3Provider from the WalletConnect provider and reload blockchain data
- Handle account/chain changes reactively via hooks instead of `window.ethereum.on()`

### 6. `src/components/ProfileDropdown.js`
- Network switching: use AppKit's provider instead of `window.ethereum.request()`
- Disconnect: call AppKit's `disconnect()` + Redux cleanup

## AppKit Configuration
```js
featuredWalletIds: [
  'c57ca95b47569778a828d19178114f4db188b89b763c899ba0be274e97267d96' // MetaMask
]
includeWalletIds: [
  'c57ca95b47569778a828d19178114f4db188b89b763c899ba0be274e97267d96' // MetaMask only
]
features: { email: false, socials: false }
themeMode: 'dark'
themeVariables: { '--w3m-accent': '#DAA520' } // Gold to match milligram.tv
```

## How It Works After Implementation
- **Desktop with MetaMask**: User clicks Connect → AppKit detects MetaMask extension → connects directly
- **Mobile browser**: User clicks Connect → AppKit modal opens → shows MetaMask → deep-links to MetaMask mobile app → user approves → WalletConnect relays connection back → app works normally
- **All transactions**: Work identically through both paths since both provide EIP-1193 compatible providers
