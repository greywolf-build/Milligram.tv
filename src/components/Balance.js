
import { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { loadBalances, transferTokens, transferEther } from '../store/interactions';
import { ethers } from 'ethers';

import paxgIcon from "../assets/paxg.svg";
import usdtIcon from "../assets/usdt.svg";
import ethIcon from "../assets/eth.svg";
import mgIcon from "../assets/mg.svg";
import mgtvIcon from "../assets/mgtv.svg";

const tokenIcons = {
  PAXG: paxgIcon,
  USDT: usdtIcon,
  ETH: ethIcon,
  MG: mgIcon,
  MGTV: mgtvIcon
}

const Balance = () => {

  const [isDeposit, setIsDeposit] = useState(true)


  const [token1TransferAmount, setToken1TransferAmount] = useState(0);
  const [token2TransferAmount, setToken2TransferAmount] = useState(0);

  const provider = useSelector(state => state.provider.connection)
  const dispatch = useDispatch()
  const account = useSelector(state => state.provider.account)
  const exchange = useSelector(state => state.exchange.contract)
  const tokens = useSelector(state => state.tokens.contracts)
  const symbols = useSelector(state => state.tokens.symbols)
  const decimals = useSelector(state => state.tokens.decimals)
  const tokenBalances = useSelector(state => state.tokens.balances)
  const exchangeBalances = useSelector(state => state.exchange.balances)
  const transferInProgress = useSelector(state => state.exchange.transferInProgress)

  const depositRef = useRef(null)
  const withdrawRef = useRef(null)


  const tabHandler = (e) => {
    if(e.target.className !== depositRef.current.className) {
      e.target.className = 'tab tab--active'
      depositRef.current.className = 'tab'
      setIsDeposit(false)
    } else {
      e.target.className = 'tab tab--active'
        withdrawRef.current.className = 'tab'
      setIsDeposit(true)
      }
  }


  const amountHandler = (e, token) => {
    if (token.address === tokens[0].address) {
      setToken1TransferAmount(e.target.value)
    } else {
      setToken2TransferAmount(e.target.value)
    }

  }

  const depositHandler = (e, token) => {
    e.preventDefault()
    const isToken0 = token.address === tokens[0].address
    const amount = isToken0 ? token1TransferAmount : token2TransferAmount

    if (token.address === ethers.constants.AddressZero) {
      transferEther(provider, exchange, 'Deposit', amount, dispatch)
    } else {
      transferTokens(provider, exchange, 'Deposit', token, amount, dispatch)
    }

    if (isToken0) setToken1TransferAmount(0)
    else setToken2TransferAmount(0)
  }

  const withdrawHandler = (e, token) => {
    e.preventDefault()
    const isToken0 = token.address === tokens[0].address
    const amount = isToken0 ? token1TransferAmount : token2TransferAmount

    if (token.address === ethers.constants.AddressZero) {
      transferEther(provider, exchange, 'Withdraw', amount, dispatch)
    } else {
      transferTokens(provider, exchange, 'Withdraw', token, amount, dispatch)
    }

    if (isToken0) setToken1TransferAmount(0)
    else setToken2TransferAmount(0)
  }
  useEffect(() => {
    if(exchange && tokens[0] && tokens[1] && account) {
      loadBalances(exchange, tokens, account, dispatch, decimals);
    }
  }, [exchange, tokens, account, transferInProgress, dispatch, decimals])

  return (
    <div className='component exchange__transfers'>
      <div className='component__header flex-between'>
        <h2>Balance</h2>
        <div className='tabs'>
          <button onClick={tabHandler} ref={depositRef} className='tab tab--active'>Deposit</button>
          <button onClick={tabHandler} ref={withdrawRef} className='tab'>Withdraw</button>
        </div>
      </div>

      {/* Deposit/Withdraw Component 1 (PAXG) */}

      <div className='exchange__transfers--form'>
        <div className='flex-between'>
          <p><small>Token</small><br /><img src={symbols && tokenIcons[symbols[0]] ? tokenIcons[symbols[0]] : paxgIcon} alt="Token Logo" />{symbols && symbols[0]}</p>
          <p><small>Wallet</small><br />{tokenBalances && tokenBalances[0]}</p>
          <p><small>Exchange</small><br />{exchangeBalances && exchangeBalances[0]}</p>
        </div>

        <form onSubmit={isDeposit ? (e) => depositHandler(e, tokens[0]) : (e) => withdrawHandler(e, tokens[0])}>
          <label htmlFor="token0">{symbols && symbols[0]} Amount</label>
          <input
          type="text"
          id='token0'
          placeholder='0.0000'
          value={token1TransferAmount === 0 ? '' : token1TransferAmount}

          onChange={(e) => amountHandler(e, tokens[0])} />

          <button className='button' type='submit'>
            {isDeposit ? (<span>Deposit</span>) : (<span>Withdraw</span>)}
          </button>
        </form>
      </div>

      <hr />

      {/* Deposit/Withdraw Component 2 (USDT/ETH) */}

      <div className='exchange__transfers--form'>
        <div className='flex-between'>
          <p><small>Token</small><br /><img src={symbols && tokenIcons[symbols[1]] ? tokenIcons[symbols[1]] : usdtIcon} alt="Token Logo" />{symbols && symbols[1]}</p>
          <p><small>Wallet</small><br />{tokenBalances && tokenBalances[1]}</p>
          <p><small>Exchange</small><br />{exchangeBalances && exchangeBalances[1]}</p>

        </div>
          <form onSubmit={isDeposit ? (e) => depositHandler(e, tokens[1]) : (e) => withdrawHandler(e, tokens[1])}>
            <label htmlFor="token1">{symbols && symbols[1]} Amount</label>
            <input
            type="text"
            id='token1'
            placeholder='0.0000'
            value={token2TransferAmount === 0 ? '' : token2TransferAmount}

            onChange={(e) => amountHandler(e, tokens[1])}
          />
          <button className='button' type='submit'>
            {isDeposit ? (<span>Deposit</span>) : (<span>Withdraw</span>)}
          </button>
        </form>
      </div>

      <hr />
    </div>
  );
}

export default Balance;
