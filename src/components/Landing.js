import GoldCrystal3D from './GoldCrystal3D'
import milligramLogo from '../assets/mili.png'
import paxgIcon from '../assets/paxg.svg'
import usdtIcon from '../assets/usdt.svg'
import ethIcon from '../assets/eth.svg'
import mgIcon from '../assets/mg.svg'
import mgtvIcon from '../assets/mgtv.svg'

const Landing = ({ onEnter }) => {
  return (
    <div className="landing">

      {/* Ambient glow */}
      <div className="landing__glow" />

      {/* Hero */}
      <section className="landing__hero">
        <img src={milligramLogo} alt="Milligram" className="landing__logo-text" />
        <GoldCrystal3D />
        <h1 className="landing__title">The Gold Standard for Web3</h1>
        <p className="landing__subtitle">
          1 MG = 1 milligram of real gold. At ~$0.16 per token, it&apos;s the unit that makes gold
          usable &mdash; for payments, AI micro-transactions, and everyday value transfer.
          <br />
          No banks. No algorithms. Just gold.
        </p>
        <button className="landing__cta" onClick={onEnter}>
          Launch App
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M5 12H19M19 12L13 6M19 12L13 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        <div className="landing__powered">
          <span>Powered by</span>
          <div className="landing__powered-logos">
            <div className="landing__powered-item">
              <img src={paxgIcon} alt="PAXG" />
              <span>PAXG</span>
            </div>
            <div className="landing__powered-divider" />
            <div className="landing__powered-item">
              <img src={ethIcon} alt="Ethereum" />
              <span>Ethereum</span>
            </div>
          </div>
        </div>
      </section>

      {/* Value Proposition */}
      <section className="landing__value">
        <h2 className="landing__value-title">Why Milligrams?</h2>
        <p className="landing__value-text">
          A troy ounce of gold costs ~$5,000 &mdash; too large for micro-payments, too imprecise for
          machine-to-machine settlement. Milligram breaks gold into its smallest practical unit:
          1 milligram. Each MG token is backed 1:1 by PAXG (physical gold in London vaults),
          redeemable at any time, and priced in a range that works for everything from
          AI agent nano-transactions to everyday purchases.
        </p>
        <div className="landing__value-stats">
          <div className="landing__value-stat">
            <strong>1 PAXG</strong>
            <span>= 31,103.5 MG</span>
          </div>
          <div className="landing__value-stat-divider" />
          <div className="landing__value-stat">
            <strong>1 MG</strong>
            <span>= 1 milligram of gold</span>
          </div>
          <div className="landing__value-stat-divider" />
          <div className="landing__value-stat">
            <strong>~$0.16</strong>
            <span>per MG today</span>
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section className="landing__features">
        <div className="landing__feature">
          <div className="landing__feature-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M21 4H3a1 1 0 00-1 1v14a1 1 0 001 1h18a1 1 0 001-1V5a1 1 0 00-1-1z" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M16 12a2 2 0 11-4 0 2 2 0 014 0z" stroke="#FFD700" strokeWidth="1.5"/>
              <path d="M2 8h20" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </div>
          <h3>Gold Vault</h3>
          <p>Lock PAXG to mint MG tokens at milligram precision. Redeem anytime &mdash; the conversion is a physical constant, not an algorithm.</p>
        </div>

        <div className="landing__feature">
          <div className="landing__feature-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 17L12 22L22 17" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 12L12 17L22 12" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3>On-Chain Exchange</h3>
          <p>A fully decentralized order book. Set your own price, place limit orders, and settle trades peer-to-peer on Ethereum.</p>
        </div>

        <div className="landing__feature">
          <div className="landing__feature-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M7 16V4M7 4L3 8M7 4L11 8" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M17 8V20M17 20L21 16M17 20L13 16" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3>Instant Swap</h3>
          <p>Swap between ETH, USDT, and PAXG in seconds through decentralized liquidity pools. No accounts, no KYC.</p>
        </div>
      </section>

      {/* Why it matters */}
      <section className="landing__features">
        <div className="landing__feature">
          <div className="landing__feature-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="12" cy="12" r="10" stroke="#FFD700" strokeWidth="1.5"/>
              <path d="M12 6v6l4 2" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3>5,000 Years of Value</h3>
          <p>Stablecoins depend on issuers. Crypto is volatile. Gold holds value across centuries &mdash; MG puts it on-chain at a scale you can actually use.</p>
        </div>

        <div className="landing__feature">
          <div className="landing__feature-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" stroke="#FFD700" strokeWidth="1.5"/>
              <path d="M8 12l2 2 4-4" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3>Built for AI &amp; Micro-Payments</h3>
          <p>At ~$0.16, MG is the perfect unit for agent-to-agent settlement, API billing, nano-transactions, and any use case where stablecoins are too centralized and crypto is too volatile.</p>
        </div>

        <div className="landing__feature">
          <div className="landing__feature-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M13 2L3 14H12L11 22L21 10H12L13 2Z" stroke="#FFD700" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3>MGTV Utility Token</h3>
          <p>The platform&apos;s governance token. Hold MGTV for a 10x fee discount on every operation. Deflationary by design &mdash; burned on every use.</p>
        </div>
      </section>

      {/* Self-custody callout */}
      <section className="landing__value">
        <h2 className="landing__value-title">100% Self-Custody. 100% On-Chain.</h2>
        <p className="landing__value-text">
          Every MG token is backed by PAXG locked in the Gold Vault smart contract.
          Every trade settles on Ethereum. Your keys, your gold &mdash; we never touch your funds.
          No sign-ups, no intermediaries, no trust required.
        </p>
      </section>

      {/* Token bar */}
      <section className="landing__tokens">
        <div className="landing__token">
          <img src={mgIcon} alt="MG" />
          <div>
            <strong>MG</strong>
            <span>Milligram</span>
          </div>
        </div>
        <div className="landing__token-divider" />
        <div className="landing__token">
          <img src={mgtvIcon} alt="MGTV" />
          <div>
            <strong>MGTV</strong>
            <span>Governance</span>
          </div>
        </div>
        <div className="landing__token-divider" />
        <div className="landing__token">
          <img src={paxgIcon} alt="PAXG" />
          <div>
            <strong>PAXG</strong>
            <span>Pax Gold</span>
          </div>
        </div>
        <div className="landing__token-divider" />
        <div className="landing__token">
          <img src={usdtIcon} alt="USDT" />
          <div>
            <strong>USDT</strong>
            <span>Tether</span>
          </div>
        </div>
        <div className="landing__token-divider" />
        <div className="landing__token">
          <img src={ethIcon} alt="ETH" />
          <div>
            <strong>ETH</strong>
            <span>Ethereum</span>
          </div>
        </div>
      </section>

      {/* Bottom */}
      <section className="landing__bottom">
        <p>The gold platform for Web3. Live on Ethereum.</p>
        <div className="landing__powered">
          <span>Powered by</span>
          <div className="landing__powered-logos">
            <div className="landing__powered-item">
              <img src={paxgIcon} alt="PAXG" />
              <span>PAXG</span>
            </div>
            <div className="landing__powered-divider" />
            <div className="landing__powered-item">
              <img src={ethIcon} alt="Ethereum" />
              <span>Ethereum</span>
            </div>
          </div>
        </div>
      </section>

    </div>
  )
}

export default Landing
