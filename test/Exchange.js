const { expect } = require('chai');
const { ethers } = require('hardhat');

const tokens = (n) => {
  return ethers.utils.parseUnits(n.toString(), 'ether')
}

describe('Exchange', () => {
  let deployer, feeAccount, guardian, exchange, token1, token2, mgtvToken
  let user1, user2, accounts

  const fullFeeRate = 3690     // 3.69%
  const discountFeeRate = 369  // 0.369%
  const mgtvBurnRate = 100     // burn rate
  const FEE_DENOMINATOR = 100000

  beforeEach(async () => {
    const Exchange = await ethers.getContractFactory('Exchange')
    const Token = await ethers.getContractFactory('Token')

    token1 = await Token.deploy('Pax Gold', 'PAXG', '1000000')
    token2 = await Token.deploy('Tether USD', 'USDT', '1000000')
    mgtvToken = await Token.deploy('Milligram TV', 'MGTV', '1000000')

    accounts = await ethers.getSigners()
    deployer = accounts[0]
    feeAccount = accounts[1]
    guardian = accounts[4]
    user1 = accounts[2]
    user2 = accounts[3]

    // Transfer tokens to users
    let transaction = await token1.connect(deployer).transfer(user1.address, tokens(100))
    await transaction.wait()

    transaction = await token2.connect(deployer).transfer(user2.address, tokens(100))
    await transaction.wait()

    exchange = await Exchange.deploy(feeAccount.address, fullFeeRate, discountFeeRate, mgtvToken.address, mgtvBurnRate, guardian.address)
  })

  // ----------------------------------------------------------------
  // DEPLOYMENT
  // ----------------------------------------------------------------
  describe('Deployment', () => {

    it('tracks the fee account', async () => {
      expect(await exchange.feeAccount()).to.equal(feeAccount.address)
    })

    it('tracks the full fee rate', async () => {
      expect(await exchange.fullFeeRate()).to.equal(fullFeeRate)
    })

    it('tracks the discount fee rate', async () => {
      expect(await exchange.discountFeeRate()).to.equal(discountFeeRate)
    })

    it('tracks the MGTV token', async () => {
      expect(await exchange.mgtvToken()).to.equal(mgtvToken.address)
    })

    it('tracks the MGTV burn rate', async () => {
      expect(await exchange.mgtvBurnRate()).to.equal(mgtvBurnRate)
    })

    it('tracks the guardian', async () => {
      expect(await exchange.guardian()).to.equal(guardian.address)
    })

    it('rejects fee rate above 10%', async () => {
      const Exchange = await ethers.getContractFactory('Exchange')
      await expect(
        Exchange.deploy(feeAccount.address, 10001, 369, mgtvToken.address, mgtvBurnRate, guardian.address)
      ).to.be.revertedWith('Fee exceeds 10%')
    })

    it('rejects discount fee > full fee', async () => {
      const Exchange = await ethers.getContractFactory('Exchange')
      await expect(
        Exchange.deploy(feeAccount.address, 500, 1000, mgtvToken.address, mgtvBurnRate, guardian.address)
      ).to.be.revertedWith('Discount fee > full fee')
    })

    it('rejects zero fee account', async () => {
      const Exchange = await ethers.getContractFactory('Exchange')
      await expect(
        Exchange.deploy('0x0000000000000000000000000000000000000000', 3690, 369, mgtvToken.address, mgtvBurnRate, guardian.address)
      ).to.be.revertedWith('Invalid fee account')
    })

    it('rejects zero MGTV token address', async () => {
      const Exchange = await ethers.getContractFactory('Exchange')
      await expect(
        Exchange.deploy(feeAccount.address, 3690, 369, '0x0000000000000000000000000000000000000000', mgtvBurnRate, guardian.address)
      ).to.be.revertedWith('Invalid MGTV token')
    })

    it('rejects zero guardian', async () => {
      const Exchange = await ethers.getContractFactory('Exchange')
      await expect(
        Exchange.deploy(feeAccount.address, 3690, 369, mgtvToken.address, mgtvBurnRate, '0x0000000000000000000000000000000000000000')
      ).to.be.revertedWith('Invalid guardian')
    })
  })

  // ----------------------------------------------------------------
  // GUARDIAN
  // ----------------------------------------------------------------
  describe('Guardian', () => {

    it('guardian can change fee account', async () => {
      const newTreasury = accounts[5]
      await exchange.connect(guardian).setFeeAccount(newTreasury.address)
      expect(await exchange.feeAccount()).to.equal(newTreasury.address)
    })

    it('emits FeeAccountUpdated event', async () => {
      const newTreasury = accounts[5]
      await expect(exchange.connect(guardian).setFeeAccount(newTreasury.address))
        .to.emit(exchange, 'FeeAccountUpdated')
        .withArgs(feeAccount.address, newTreasury.address)
    })

    it('rejects non-guardian from changing fee account', async () => {
      await expect(
        exchange.connect(user1).setFeeAccount(user1.address)
      ).to.be.revertedWith('Not guardian')
    })

    it('rejects setting fee account to zero address', async () => {
      await expect(
        exchange.connect(guardian).setFeeAccount('0x0000000000000000000000000000000000000000')
      ).to.be.revertedWith('Invalid fee account')
    })

    it('guardian can transfer guardian role', async () => {
      const newGuardian = accounts[6]
      await exchange.connect(guardian).transferGuardian(newGuardian.address)
      expect(await exchange.guardian()).to.equal(newGuardian.address)
    })

    it('emits GuardianTransferred event', async () => {
      const newGuardian = accounts[6]
      await expect(exchange.connect(guardian).transferGuardian(newGuardian.address))
        .to.emit(exchange, 'GuardianTransferred')
        .withArgs(guardian.address, newGuardian.address)
    })

    it('old guardian loses access after transfer', async () => {
      const newGuardian = accounts[6]
      await exchange.connect(guardian).transferGuardian(newGuardian.address)

      await expect(
        exchange.connect(guardian).setFeeAccount(user1.address)
      ).to.be.revertedWith('Not guardian')
    })

    it('new guardian can change fee account after transfer', async () => {
      const newGuardian = accounts[6]
      const newTreasury = accounts[7]
      await exchange.connect(guardian).transferGuardian(newGuardian.address)
      await exchange.connect(newGuardian).setFeeAccount(newTreasury.address)
      expect(await exchange.feeAccount()).to.equal(newTreasury.address)
    })

    it('guardian can set MGTV burn rate', async () => {
      await exchange.connect(guardian).setMgtvBurnRate(200)
      expect(await exchange.mgtvBurnRate()).to.equal(200)
    })
  })

  // ----------------------------------------------------------------
  // MGTV BURN FEE MECHANISM
  // ----------------------------------------------------------------
  describe('MGTV Burn Fee Mechanism', () => {

    it('charges full fee (3.69%) when filler has no MGTV', async () => {
      // Setup: user1 deposits token1, user2 deposits token2
      let transaction = await token1.connect(user1).approve(exchange.address, tokens(10))
      await transaction.wait()
      transaction = await exchange.connect(user1).depositToken(token1.address, tokens(10))
      await transaction.wait()

      transaction = await token2.connect(user2).approve(exchange.address, tokens(20))
      await transaction.wait()
      transaction = await exchange.connect(user2).depositToken(token2.address, tokens(20))
      await transaction.wait()

      // user1 makes order: get 10 token2, give 10 token1
      transaction = await exchange.connect(user1).makeOrder(token2.address, tokens(10), token1.address, tokens(10))
      await transaction.wait()

      // user2 fills (no MGTV → full fee 3.69%)
      transaction = await exchange.connect(user2).fillOrder(1)
      await transaction.wait()

      // Fee: 10 * 3690 / 100000 = 0.369 token2
      const feeBalance = await exchange.balanceOf(token2.address, feeAccount.address)
      expect(feeBalance).to.equal(tokens(0.369))

      // user2 should have: 20 - 10 - 0.369 = 9.631 token2 + 10 token1
      expect(await exchange.balanceOf(token2.address, user2.address)).to.equal(tokens(9.631))
      expect(await exchange.balanceOf(token1.address, user2.address)).to.equal(tokens(10))
    })

    it('charges discount fee (0.369%) and burns MGTV when filler has enough MGTV', async () => {
      // Setup: user1 deposits token1, user2 deposits token2 + MGTV
      let transaction = await token1.connect(user1).approve(exchange.address, tokens(10))
      await transaction.wait()
      transaction = await exchange.connect(user1).depositToken(token1.address, tokens(10))
      await transaction.wait()

      transaction = await token2.connect(user2).approve(exchange.address, tokens(20))
      await transaction.wait()
      transaction = await exchange.connect(user2).depositToken(token2.address, tokens(20))
      await transaction.wait()

      // Give user2 MGTV and deposit to exchange
      await mgtvToken.connect(deployer).transfer(user2.address, tokens(1000))
      transaction = await mgtvToken.connect(user2).approve(exchange.address, tokens(1000))
      await transaction.wait()
      transaction = await exchange.connect(user2).depositToken(mgtvToken.address, tokens(1000))
      await transaction.wait()

      const initialMgtvSupply = await mgtvToken.totalSupply()

      // user1 makes order: get 10 token2, give 10 token1
      transaction = await exchange.connect(user1).makeOrder(token2.address, tokens(10), token1.address, tokens(10))
      await transaction.wait()

      // user2 fills (has MGTV → discount fee 0.369% + burn MGTV)
      transaction = await exchange.connect(user2).fillOrder(1)
      await transaction.wait()

      // Discount fee: 10 * 369 / 100000 = 0.0369 token2
      const feeBalance = await exchange.balanceOf(token2.address, feeAccount.address)
      expect(feeBalance).to.equal(tokens(0.0369))

      // user2 token2: 20 - 10 - 0.0369 = 9.9631
      expect(await exchange.balanceOf(token2.address, user2.address)).to.equal(tokens(9.9631))

      // MGTV burned: 10 * 100 / 100000 = 0.01
      const mgtvBurnAmount = tokens(10).mul(mgtvBurnRate).div(FEE_DENOMINATOR)
      expect(await exchange.balanceOf(mgtvToken.address, user2.address)).to.equal(tokens(1000).sub(mgtvBurnAmount))

      // Verify MGTV totalSupply decreased
      expect(await mgtvToken.totalSupply()).to.equal(initialMgtvSupply.sub(mgtvBurnAmount))
    })

    it('falls back to full fee when filler has insufficient MGTV', async () => {
      // Setup: user1 deposits token1, user2 deposits token2 + tiny MGTV
      let transaction = await token1.connect(user1).approve(exchange.address, tokens(10))
      await transaction.wait()
      transaction = await exchange.connect(user1).depositToken(token1.address, tokens(10))
      await transaction.wait()

      transaction = await token2.connect(user2).approve(exchange.address, tokens(20))
      await transaction.wait()
      transaction = await exchange.connect(user2).depositToken(token2.address, tokens(20))
      await transaction.wait()

      // Give user2 a tiny amount of MGTV (not enough for burn)
      await mgtvToken.connect(deployer).transfer(user2.address, tokens(0.001))
      transaction = await mgtvToken.connect(user2).approve(exchange.address, tokens(0.001))
      await transaction.wait()
      transaction = await exchange.connect(user2).depositToken(mgtvToken.address, tokens(0.001))
      await transaction.wait()

      // user1 makes order
      transaction = await exchange.connect(user1).makeOrder(token2.address, tokens(10), token1.address, tokens(10))
      await transaction.wait()

      // user2 fills — insufficient MGTV → falls back to full fee
      transaction = await exchange.connect(user2).fillOrder(1)
      await transaction.wait()

      // Full fee: 10 * 3690 / 100000 = 0.369
      const feeBalance = await exchange.balanceOf(token2.address, feeAccount.address)
      expect(feeBalance).to.equal(tokens(0.369))
    })
  })

  // ----------------------------------------------------------------
  // DEPOSITING TOKENS
  // ----------------------------------------------------------------
  describe('Depositing Tokens', () => {
    let transaction, result
    let amount = tokens(10)

    describe('Success', () => {
      beforeEach(async () => {
        transaction = await token1.connect(user1).approve(exchange.address, amount)
        result = await transaction.wait()
        transaction = await exchange.connect(user1).depositToken(token1.address, amount)
        result = await transaction.wait()
      })

      it('tracks the token deposit', async () => {
        expect(await token1.balanceOf(exchange.address)).to.equal(amount)
        expect(await exchange.tokens(token1.address, user1.address)).to.equal(amount)
        expect(await exchange.balanceOf(token1.address, user1.address)).to.equal(amount)
      })

      it('emits a Deposit event', async () => {
        const event = result.events[1]
        expect(event.event).to.equal('Deposit')

        const args = event.args
        expect(args.token).to.equal(token1.address)
        expect(args.user).to.equal(user1.address)
        expect(args.amount).to.equal(amount)
        expect(args.balance).to.equal(amount)
      })

    })

    describe('Failure', () => {
      it('fails when no tokens are approved', async () => {
        await expect(exchange.connect(user1).depositToken(token1.address, amount)).to.be.reverted
      })
    })

  })


  // ----------------------------------------------------------------
  // WITHDRAWING TOKENS
  // ----------------------------------------------------------------
  describe('Withdrawing Tokens', () => {
    let transaction, result
    let amount = tokens(10)

    describe('Success', () => {
      beforeEach(async () => {
        transaction = await token1.connect(user1).approve(exchange.address, amount)
        result = await transaction.wait()
        transaction = await exchange.connect(user1).depositToken(token1.address, amount)
        result = await transaction.wait()

        transaction = await exchange.connect(user1).withdrawToken(token1.address, amount)
        result = await transaction.wait()
      })

      it('withdraws token funds', async () => {
        expect(await token1.balanceOf(exchange.address)).to.equal(0)
        expect(await exchange.tokens(token1.address, user1.address)).to.equal(0)
        expect(await exchange.balanceOf(token1.address, user1.address)).to.equal(0)
      })

      it('emits a Withdraw event', async () => {
        const event = result.events[1]
        expect(event.event).to.equal('Withdraw')

        const args = event.args
        expect(args.token).to.equal(token1.address)
        expect(args.user).to.equal(user1.address)
        expect(args.amount).to.equal(amount)
        expect(args.balance).to.equal(0)
      })

    })

    describe('Failure', () => {
      it('fails for insufficient balances', async () => {
        await expect(exchange.connect(user1).withdrawToken(token1.address, amount)).to.be.reverted
      })
    })

  })

  // ----------------------------------------------------------------
  // DEPOSITING ETHER
  // ----------------------------------------------------------------
  describe('Depositing Ether', () => {
    let transaction, result
    let amount = tokens(1)

    describe('Success', () => {
      beforeEach(async () => {
        transaction = await exchange.connect(user1).depositEther({ value: amount })
        result = await transaction.wait()
      })

      it('tracks the ETH deposit', async () => {
        expect(await exchange.tokens(ethers.constants.AddressZero, user1.address)).to.equal(amount)
        expect(await exchange.balanceOf(ethers.constants.AddressZero, user1.address)).to.equal(amount)
      })

      it('emits a Deposit event', async () => {
        const event = result.events[0]
        expect(event.event).to.equal('Deposit')

        const args = event.args
        expect(args.token).to.equal(ethers.constants.AddressZero)
        expect(args.user).to.equal(user1.address)
        expect(args.amount).to.equal(amount)
        expect(args.balance).to.equal(amount)
      })
    })

    describe('Failure', () => {
      it('fails when sending 0 ETH', async () => {
        await expect(
          exchange.connect(user1).depositEther({ value: 0 })
        ).to.be.revertedWith('Must send ETH')
      })
    })
  })

  // ----------------------------------------------------------------
  // WITHDRAWING ETHER
  // ----------------------------------------------------------------
  describe('Withdrawing Ether', () => {
    let transaction, result
    let amount = tokens(1)

    describe('Success', () => {
      beforeEach(async () => {
        transaction = await exchange.connect(user1).depositEther({ value: amount })
        await transaction.wait()

        transaction = await exchange.connect(user1).withdrawEther(amount)
        result = await transaction.wait()
      })

      it('withdraws ETH funds', async () => {
        expect(await exchange.tokens(ethers.constants.AddressZero, user1.address)).to.equal(0)
        expect(await exchange.balanceOf(ethers.constants.AddressZero, user1.address)).to.equal(0)
      })

      it('emits a Withdraw event', async () => {
        const event = result.events[0]
        expect(event.event).to.equal('Withdraw')

        const args = event.args
        expect(args.token).to.equal(ethers.constants.AddressZero)
        expect(args.user).to.equal(user1.address)
        expect(args.amount).to.equal(amount)
        expect(args.balance).to.equal(0)
      })
    })

    describe('Failure', () => {
      it('fails for insufficient ETH balance', async () => {
        await expect(
          exchange.connect(user1).withdrawEther(amount)
        ).to.be.revertedWith('Insufficient ETH balance')
      })
    })
  })

  // ----------------------------------------------------------------
  // DEPOSIT/WITHDRAW TOKEN GUARDS
  // ----------------------------------------------------------------
  describe('Token address(0) guards', () => {
    it('depositToken rejects address(0)', async () => {
      await expect(
        exchange.connect(user1).depositToken(ethers.constants.AddressZero, tokens(1))
      ).to.be.revertedWith('Use depositEther for ETH')
    })

    it('withdrawToken rejects address(0)', async () => {
      await expect(
        exchange.connect(user1).withdrawToken(ethers.constants.AddressZero, tokens(1))
      ).to.be.revertedWith('Use withdrawEther for ETH')
    })
  })

  // ----------------------------------------------------------------
  // CHECKING BALANCES
  // ----------------------------------------------------------------
  describe('Checking Balances', () => {
    let transaction, result
    let amount = tokens(1)

    beforeEach(async () => {
      transaction = await token1.connect(user1).approve(exchange.address, amount)
      result = await transaction.wait()
      transaction = await exchange.connect(user1).depositToken(token1.address, amount)
      result = await transaction.wait()
    })

    it('returns user balance', async () => {
      expect(await exchange.balanceOf(token1.address, user1.address)).to.equal(amount)
    })

  })

  // ----------------------------------------------------------------
  // MAKING ORDERS
  // ----------------------------------------------------------------
  describe('Making orders', () => {
    let transaction, result
    let amount = tokens(1)

    describe('Success', () => {
      beforeEach(async () => {
        transaction = await token1.connect(user1).approve(exchange.address, amount)
        result = await transaction.wait()
        transaction = await exchange.connect(user1).depositToken(token1.address, amount)
        result = await transaction.wait()

        transaction = await exchange.connect(user1).makeOrder(token2.address, amount, token1.address, amount)
        result = await transaction.wait()
      })

      it('tracks the newly created order', async () => {
        expect(await exchange.orderCount()).to.equal(1)
      })

      it('emits an Order event', async () => {
        const event = result.events[0]
        expect(event.event).to.equal('Order')

        const args = event.args
        expect(args.id).to.equal(1)
        expect(args.user).to.equal(user1.address)
        expect(args.tokenGet).to.equal(token2.address)
        expect(args.amountGet).to.equal(tokens(1))
        expect(args.tokenGive).to.equal(token1.address)
        expect(args.amountGive).to.equal(tokens(1))
        expect(args.timestamp).to.at.least(1)
      })

    })

    describe('Failure', () => {
      it('rejects with no balance', async () => {
        await expect(exchange.connect(user1).makeOrder(token2.address, tokens(1), token1.address, tokens(1))).to.be.reverted
      })

      it('rejects zero amountGet', async () => {
        let tx = await token1.connect(user1).approve(exchange.address, amount)
        await tx.wait()
        tx = await exchange.connect(user1).depositToken(token1.address, amount)
        await tx.wait()

        await expect(
          exchange.connect(user1).makeOrder(token2.address, tokens(0), token1.address, amount)
        ).to.be.revertedWith('Amounts must be > 0')
      })

      it('rejects zero amountGive', async () => {
        let tx = await token1.connect(user1).approve(exchange.address, amount)
        await tx.wait()
        tx = await exchange.connect(user1).depositToken(token1.address, amount)
        await tx.wait()

        await expect(
          exchange.connect(user1).makeOrder(token2.address, amount, token1.address, tokens(0))
        ).to.be.revertedWith('Amounts must be > 0')
      })

      it('rejects same token pair', async () => {
        let tx = await token1.connect(user1).approve(exchange.address, amount)
        await tx.wait()
        tx = await exchange.connect(user1).depositToken(token1.address, amount)
        await tx.wait()

        await expect(
          exchange.connect(user1).makeOrder(token1.address, amount, token1.address, amount)
        ).to.be.revertedWith('Tokens must differ')
      })
    })
  })

  // ----------------------------------------------------------------
  // ORDER ACTIONS
  // ----------------------------------------------------------------
  describe('Order actions', () => {
    let transaction, result
    let amount = tokens(1)

    beforeEach(async () => {
      // user1 deposits token1
      transaction = await token1.connect(user1).approve(exchange.address, amount)
      result = await transaction.wait()
      transaction = await exchange.connect(user1).depositToken(token1.address, amount)
      result = await transaction.wait()

      // user2 deposits token2
      transaction = await token2.connect(user2).approve(exchange.address, tokens(2))
      result = await transaction.wait()
      transaction = await exchange.connect(user2).depositToken(token2.address, tokens(2))
      result = await transaction.wait()

      // Make an order
      transaction = await exchange.connect(user1).makeOrder(token2.address, amount, token1.address, amount)
      result = await transaction.wait()
    })

    // ----------------------------------------------------------------
    // CANCELLING ORDERS
    // ----------------------------------------------------------------
    describe('Cancelling orders', () => {
      describe('Success', () => {
        beforeEach(async () => {
          transaction = await exchange.connect(user1).cancelOrder(1)
          result = await transaction.wait()
        })

        it('updates canceled orders', async () => {
          expect(await exchange.orderCancelled(1)).to.equal(true)
        })

        it('emits a Cancel event', async () => {
          const event = result.events[0]
          expect(event.event).to.equal('Cancel')

          const args = event.args
          expect(args.id).to.equal(1)
          expect(args.user).to.equal(user1.address)
          expect(args.tokenGet).to.equal(token2.address)
          expect(args.amountGet).to.equal(tokens(1))
          expect(args.tokenGive).to.equal(token1.address)
          expect(args.amountGive).to.equal(tokens(1))
          expect(args.timestamp).to.at.least(1)
        })

      })

      describe('Failure', () => {
        it('rejects invalid order ids', async () => {
          const invalidOrderId = 99999
          await expect(exchange.connect(user1).cancelOrder(invalidOrderId)).to.be.reverted
        })

        it('rejects unauthorized cancelations', async () => {
          await expect(exchange.connect(user2).cancelOrder(1)).to.be.reverted
        })

        it('rejects already cancelled orders', async () => {
          transaction = await exchange.connect(user1).cancelOrder(1)
          await transaction.wait()

          await expect(
            exchange.connect(user1).cancelOrder(1)
          ).to.be.revertedWith('Already cancelled')
        })

        it('rejects order id 0', async () => {
          await expect(
            exchange.connect(user1).cancelOrder(0)
          ).to.be.revertedWith('Order does not exist')
        })
      })

    })

    // ----------------------------------------------------------------
    // FILLING ORDERS
    // ----------------------------------------------------------------
    describe('Filling orders', () => {

      describe('Success', () => {

        beforeEach(async () => {
          // user2 fills order (no MGTV tokens, full fee 3.69%)
          transaction = await exchange.connect(user2).fillOrder('1')
          result = await transaction.wait()
        })

        it('executes the trade and charges full fee (3.69% without MGTV)', async () => {
          // Fee: 1 token2 * 3690 / 100000 = 0.0369 token2
          // Token Give (token1)
          expect(await exchange.balanceOf(token1.address, user1.address)).to.equal(tokens(0))
          expect(await exchange.balanceOf(token1.address, user2.address)).to.equal(tokens(1))
          expect(await exchange.balanceOf(token1.address, feeAccount.address)).to.equal(tokens(0))
          // Token Get (token2)
          expect(await exchange.balanceOf(token2.address, user1.address)).to.equal(tokens(1))
          expect(await exchange.balanceOf(token2.address, user2.address)).to.equal(tokens(0.9631))
          expect(await exchange.balanceOf(token2.address, feeAccount.address)).to.equal(tokens(0.0369))
        })

        it('updates filled orders', async () => {
          expect(await exchange.orderFilled(1)).to.equal(true)
        })

        it('emits a Trade event', async () => {
          const event = result.events[0]
          expect(event.event).to.equal('Trade')

          const args = event.args
          expect(args.id).to.equal(1)
          expect(args.user).to.equal(user2.address)
          expect(args.tokenGet).to.equal(token2.address)
          expect(args.amountGet).to.equal(tokens(1))
          expect(args.tokenGive).to.equal(token1.address)
          expect(args.amountGive).to.equal(tokens(1))
          expect(args.creator).to.equal(user1.address)
          expect(args.timestamp).to.at.least(1)
        })

      })

      describe('Failure', () => {
        it('rejects invalid order ids', async () => {
          const invalidOrderId = 99999
          await expect(exchange.connect(user2).fillOrder(invalidOrderId)).to.be.reverted
        })

        it('rejects already filled orders', async () => {
          transaction = await exchange.connect(user2).fillOrder(1)
          await transaction.wait()

          await expect(
            exchange.connect(user2).fillOrder(1)
          ).to.be.revertedWith('Already filled')
        })

        it('rejects canceled orders', async () => {
          transaction = await exchange.connect(user1).cancelOrder(1)
          await transaction.wait()

          await expect(
            exchange.connect(user2).fillOrder(1)
          ).to.be.revertedWith('Order is cancelled')
        })

        it('rejects when filler has insufficient balance for trade + fee', async () => {
          // user2 withdraws most tokens, leaving not enough for trade + fee
          transaction = await exchange.connect(user2).withdrawToken(token2.address, tokens(1.5))
          await transaction.wait()

          await expect(
            exchange.connect(user2).fillOrder(1)
          ).to.be.revertedWith('Insufficient balance for trade + fee')
        })
      })

    })

  })

  // ----------------------------------------------------------------
  // REENTRANCY PROTECTION
  // ----------------------------------------------------------------
  describe('Reentrancy Protection', () => {
    let reentrantToken

    beforeEach(async () => {
      const ReentrantToken = await ethers.getContractFactory('ReentrantToken')
      reentrantToken = await ReentrantToken.deploy('1000000')

      // Transfer reentrant tokens to user1
      await reentrantToken.connect(deployer).transfer(user1.address, tokens(100))

      // user1 deposits reentrant tokens
      await reentrantToken.connect(user1).approve(exchange.address, tokens(100))
      await exchange.connect(user1).depositToken(reentrantToken.address, tokens(100))
    })

    it('blocks reentrancy on withdrawToken', async () => {
      // Set attack: when exchange calls reentrantToken.transfer(), it will try to re-enter withdrawToken
      await reentrantToken.connect(deployer).setAttack(exchange.address, tokens(10), 1)

      // Attempt withdraw — should be blocked by nonReentrant
      await expect(
        exchange.connect(user1).withdrawToken(reentrantToken.address, tokens(10))
      ).to.be.reverted
    })

    it('CEI pattern protects balance even without reentrancy guard', async () => {
      // Even if reentrancy guard didn't exist, CEI pattern means
      // balance is decremented before external call.
      // We verify balance is correct after normal withdrawal.
      await exchange.connect(user1).withdrawToken(reentrantToken.address, tokens(10))
      expect(await exchange.balanceOf(reentrantToken.address, user1.address)).to.equal(tokens(90))
    })
  })

})
