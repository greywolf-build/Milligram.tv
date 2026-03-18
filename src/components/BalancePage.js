import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { ethers } from 'ethers'
import { transferTokens, transferEther } from '../store/interactions'
import config from '../config.json'
import TOKEN_ARTIFACT from '../abis/Token.json'
import paxgIcon from '../assets/paxg.svg'
import usdtIcon from '../assets/usdt.svg'
import ethIcon from '../assets/eth.svg'
import mgIcon from '../assets/mg.svg'
import mgtvIcon from '../assets/mgtv.svg'

const TOKEN_ABI = TOKEN_ARTIFACT.abi

const tokenMeta = {
  PAXG: { icon: paxgIcon, name: 'Pax Gold' },
  USDT: { icon: usdtIcon, name: 'Tether' },
  MG:   { icon: mgIcon,   name: 'Milligram' },
  MGTV: { icon: mgtvIcon, name: 'Milligram TV' },
  ETH:  { icon: ethIcon,  name: 'Ethereum' }
}

const TokenRow = ({ symbol, walletBalance, exchangeBalance, token, canTransfer, isEther, provider, exchange, dispatch }) => {
  const [amount, setAmount] = useState('')
  const [maxMode, setMaxMode] = useState(null)

  const meta = tokenMeta[symbol] || { icon: paxgIcon, name: symbol }

  const handleTransfer = (type) => {
    if (!amount) return
    if (isEther) {
      transferEther(provider, exchange, type, amount, dispatch)
    } else {
      if (!token) return
      transferTokens(provider, exchange, type, token, amount, dispatch)
    }
    setAmount('')
    setMaxMode(null)
  }

  const handleMax = (type) => {
    if (type === 'deposit') {
      setAmount(walletBalance || '0')
      setMaxMode('deposit')
    } else {
      setAmount(exchangeBalance || '0')
      setMaxMode('withdraw')
    }
  }

  return (
    <div className="bal-row">
      <div className="bal-row__info">
        <img src={meta.icon} alt={symbol} className="bal-row__icon" />
        <span className="bal-row__symbol">{symbol}</span>
      </div>
      <div className="bal-row__col">
        <span className="bal-row__label">Wallet</span>
        <span className="bal-row__value">{walletBalance || '0'}</span>
      </div>
      <div className="bal-row__col">
        <span className="bal-row__label">Exchange</span>
        <span className="bal-row__value">{exchangeBalance || '0'}</span>
      </div>
      {canTransfer && (
        <div className="bal-row__actions">
          <input
            type="text"
            placeholder="0.00"
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setMaxMode(null) }}
            className="bal-row__input"
          />
          <button
            className={`bal-row__btn bal-row__btn--max ${maxMode === 'deposit' ? 'bal-row__btn--max-active' : ''}`}
            type="button"
            onClick={() => handleMax('deposit')}
            title="Max deposit (wallet balance)"
          >
            <span>MAX</span>
          </button>
          <button className="bal-row__btn bal-row__btn--deposit" type="button" onClick={() => handleTransfer('Deposit')} title="Deposit">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
          </button>
          <button
            className={`bal-row__btn bal-row__btn--max ${maxMode === 'withdraw' ? 'bal-row__btn--max-active' : ''}`}
            type="button"
            onClick={() => handleMax('withdraw')}
            title="Max withdraw (exchange balance)"
          >
            <span>MAX</span>
          </button>
          <button className="bal-row__btn bal-row__btn--withdraw" type="button" onClick={() => handleTransfer('Withdraw')} title="Withdraw">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
          </button>
        </div>
      )}
    </div>
  )
}

const BalancePage = ({ onClose }) => {
  const dispatch = useDispatch()
  const provider = useSelector(state => state.provider.connection)
  const account = useSelector(state => state.provider.account)
  const ethBalance = useSelector(state => state.provider.balance)
  const exchange = useSelector(state => state.exchange.contract)
  const chainId = useSelector(state => state.provider.chainId)
  const transferInProgress = useSelector(state => state.exchange.transferInProgress)

  const [balances, setBalances] = useState({})
  const [tokenContracts, setTokenContracts] = useState({})

  useEffect(() => {
    const loadAllBalances = async () => {
      if (!provider || !account || !exchange?.address || !chainId || !config[chainId]) return

      const cfg = config[chainId]
      const symbols = ['PAXG', 'MG', 'MGTV', 'USDT']
      const contracts = {}
      const bals = {}

      for (const sym of symbols) {
        if (cfg[sym] && cfg[sym].address) {
          try {
            const contract = new ethers.Contract(cfg[sym].address, TOKEN_ABI, provider)
            contracts[sym] = contract

            const decimals = await contract.decimals()
            const walletBal = await contract.balanceOf(account)
            const exchBal = await exchange.balanceOf(cfg[sym].address, account)

            bals[sym] = {
              wallet: ethers.utils.formatUnits(walletBal, decimals),
              exchange: ethers.utils.formatUnits(exchBal, decimals)
            }
          } catch (e) {
            console.error(`Error loading ${sym} balance:`, e)
          }
        }
      }

      try {
        const ethExchBal = await exchange.balanceOf(ethers.constants.AddressZero, account)
        bals['ETH'] = {
          exchange: ethers.utils.formatEther(ethExchBal)
        }
      } catch (e) {
        console.error('Error loading ETH exchange balance:', e)
      }

      setTokenContracts(contracts)
      setBalances(bals)
    }

    loadAllBalances()
  }, [provider, account, exchange, chainId, transferInProgress, dispatch])

  const renderRow = (sym, { isEther } = {}) => (
    <TokenRow
      key={sym}
      symbol={sym}
      walletBalance={isEther ? (ethBalance ? Number(ethBalance).toFixed(4) : '0') : balances[sym]?.wallet}
      exchangeBalance={isEther ? (balances['ETH']?.exchange || '0') : (balances[sym]?.exchange)}
      token={tokenContracts[sym]}
      canTransfer={isEther || !!tokenContracts[sym]}
      isEther={!!isEther}
      provider={provider}
      exchange={exchange}
      dispatch={dispatch}
    />
  )

  return (
    <div className="balance-page">
      <div className="balance-page__header">
        <h2>Balances</h2>
        <button className="button--sm" onClick={onClose}>Back to Trading</button>
      </div>

      <div className="bal-groups">
        <div className="bal-group">
          <h3 className="bal-group__title">Gold</h3>
          {renderRow('PAXG')}
          {renderRow('MG')}
          {renderRow('MGTV')}
        </div>

        <div className="bal-group">
          <h3 className="bal-group__title">Currency</h3>
          {renderRow('ETH', { isEther: true })}
          {renderRow('USDT')}
        </div>
      </div>
    </div>
  )
}

export default BalancePage
