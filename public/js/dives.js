// "Go deeper": three small puzzles under every island. Plain data, so a test can check that each one can be solved.
import { coins, num, pct, range } from './format.js';
import { option } from './math.js';

/** Move sliders until run(values).ok, then open the chest. `bars` are [name, height, shown text, colour]. */
const calc = (title, text, task, controls, run, gem) => ({ type: 'calc', title, text, task, controls, run, gem });
/** Guess a number, then see the real one. `answer` may be [from, to]. */
const guess = (title, text, [min, max, step, start, unit], answer, gem) => ({ type: 'guess', title, text, controls: [range('guess', 'Your guess', min, max, start, step, unit)], answer: [answer].flat(), unit, gem });
/** Put every item in the right one of two bins. Items are [text, 0 or 1, why]. */
const sort = (title, text, bins, items, gem) => ({ type: 'sort', title, text, bins, items, gem });

const grown = (monthly, ratePct, months) => { const r = ratePct / 1200; return monthly * (((1 + r) ** months - 1) / r); };
const score = (growth, bumps) => (growth - 3) / bumps;
const PUMP = [10, 10, 12, 18, 30, 45, 50, 22, 12, 9, 8];
const BOOK = [100, 101, 102, 104, 108]; // 100 shares wait at each price

export const DIVES = {
  inflation: [
    calc('The rule of 72', 'How long until prices double? There is a shortcut: divide 72 by the yearly rise.', 'Find the yearly rise that doubles prices in 9 years.',
      [range('rate', 'Prices rise each year', 1, 12, 3, 1, '%')],
      ({ rate }) => { const real = Math.log(2) / Math.log(1 + rate / 100); return { ok: rate === 8, bars: [['The shortcut', 72 / rate, `${num(72 / rate, 1)} years`, 'blue'], ['The real answer', real, `${num(real, 1)} years`, 'gold']], say: `At ${rate}% a year, prices double in about ${num(real)} years.` }; },
      'The same shortcut works for savings. Money growing 8% a year doubles in about 9 years, and at 6% it takes 12.'),
    guess('What the experts aim for', 'The {central bank|central bank} of a country tries to keep prices rising slowly and steadily. In the United States and the euro area, how much a year do they aim for?', [0, 10, 0.5, 6, '%'], 2,
      'They aim for 2% a year, and India aims for 4%. A little inflation is wanted on purpose. When prices fall, people stop buying and wait, and shops close.'),
    sort('Richer, or just bigger numbers?', 'More coins do not always buy more things. What happened to each of these people?', ['Can buy more', 'Can buy less'], [
      ['Pay went up 5%. Prices went up 3%.', 0, 'Pay outran prices by about 2%.'],
      ['Savings grew 2%. Prices rose 6%.', 1, 'The pile grew, but prices grew faster.'],
      ['Cash under the bed. Prices rose 1%.', 1, 'The cash earned nothing, so even 1% hurts.'],
      ['Savings grew 4%. Prices did not move.', 0, 'All 4% is real.'],
      ['Pay stayed the same. Prices fell 1%.', 0, 'Same coins, cheaper things.'],
    ], 'Growth after inflation is called the {real return}. If your money grows 7% and prices rise 3%, your real return is about 4%.'),
  ],

  budget: [
    calc('The small daily habit', 'A few coins a day feels like nothing. Compare spending it with putting it in something that grows 6% a year.', 'Find a daily habit that would have grown to 50,000 coins.',
      [range('day', 'Coins a day', 1, 10, 3, 0.5), range('years', 'Years', 1, 30, 5)],
      ({ day, years }) => { const spent = day * 365 * years, could = grown((day * 365) / 12, 6, years * 12); return { ok: could >= 50000, bars: [['Spent', spent, num(spent), 'down'], ['Could have grown to', could, num(could), 'gold']], say: `${num(day, day % 1 ? 1 : 0)} coins a day is ${coins(spent)} in ${years} years.` }; },
      'This is not a reason to give up every coffee. It is a reason to pick the habits you truly enjoy and drop the ones you barely notice.'),
    sort('Need or treat?', 'Lena goes through last month’s spending. Help her decide.', ['Need', 'Treat'], [
      ['Rent', 0, 'She has to live somewhere.'],
      ['New headphones. The old ones still work.', 1, 'Nice to have, and it can wait.'],
      ['Bus pass to get to work', 0, 'Without it she cannot earn.'],
      ['A third film subscription', 1, 'Easy to stop, easy to restart.'],
      ['Medicine', 0, 'This one comes before almost everything.'],
    ], 'You draw the line, and honest answers differ. What matters is that you chose, not the shop. Look for payments that repeat every month, because those are the ones people forget.'),
    guess('The rainy-day jar', 'A broken phone, a lost job, a month of being ill. How many months of living costs do many guides suggest keeping within easy reach?', [0, 24, 1, 12, ' months'], [3, 6],
      'Three to six months is the usual advice. It is called an {emergency fund}. It means bad luck does not force you to borrow, or to sell something at a bad time.'),
  ],

  saving: [
    calc('What a card really costs', 'Cards quote a yearly rate, but they add interest every month. Then you pay interest on that interest.', 'Find the quoted rate that really costs more than 40% a year.',
      [range('apr', 'Rate the card quotes', 10, 45, 20, 1, '%')],
      ({ apr }) => { const real = ((1 + apr / 1200) ** 12 - 1) * 100; return { ok: real > 40, bars: [['Quoted', apr, `${apr}%`, 'blue'], ['Real yearly cost', real, `${num(real, 1)}%`, 'down']], say: `The bank says ${apr}%. Over a year it takes ${num(real, 1)}%.` }; },
      'The quoted number is the {APR}. A 30% card really costs about 34.5% a year. Compare cards by what you would pay back in total.'),
    calc('The ten-year head start', 'Ana pays in 100 coins a month from age 25 to 35, then stops completely. Ben starts at 35 and never stops until 65. Both earn 7% a year.', 'Find out what Ben must pay each month to catch Ana.',
      [range('ben', 'Ben pays each month', 50, 200, 80, 5)],
      ({ ben }) => { const ana = grown(100, 7, 120) * (1 + 7 / 1200) ** 360, his = grown(ben, 7, 360); return { ok: his >= ana, bars: [['Ana at 65', ana, num(ana), 'gold'], ['Ben at 65', his, num(his), 'blue']], say: `Ana paid in 12,000 coins. Ben paid in ${num(ben * 360)}.` }; },
      'Ana paid in 12,000 coins and Ben needs more than 41,000 to match her. Her early coins simply had more years to grow.'),
    sort('If the bank fails', 'Banks can go bust. In many countries a public scheme gives people their deposits back, up to a limit. What does it cover?', ['Covered', 'Not covered'], [
      ['A savings account, below the limit', 0, 'This is exactly what the scheme is for.'],
      ['The part of your savings above the limit', 1, 'Some people split large sums between banks for this reason.'],
      ['Shares you bought in the bank’s app, when their price falls', 1, 'No scheme pays you back when prices fall.'],
      ['Your everyday account, below the limit', 0, 'Everyday accounts usually count too.'],
      ['Cryptocurrency', 1, 'It is not a bank deposit.'],
    ], 'The limit is 250,000 dollars per person and bank in the United States and 100,000 euros in the European Union. Look up the rule where you live.'),
  ],

  insurance: [
    calc('Pick your excess', 'With an {excess}, you pay the first part of any claim yourself. In return your fee goes down.', 'You make one claim in ten years. Find the excess that costs you least in total.',
      [range('excess', 'You pay first', 0, 1000, 0, 100)],
      ({ excess }) => { const quiet = 10 * (120 + 120 * Math.exp(-excess / 300)), one = quiet + excess; return { ok: excess === 400, bars: [['Ten quiet years', quiet, num(quiet), 'gold'], ['Ten years, one claim', one, num(one), 'down']], say: `The fee is ${coins(quiet / 10)} a year.` }; },
      'A higher excess saves money every quiet year. Never choose one you could not pay tomorrow without borrowing.'),
    sort('Insure it or skip it?', 'Every fee you pay is money you cannot save. Where is it worth paying?', ['Insure', 'Skip'], [
      ['Your home', 0, 'Few people could rebuild one from savings.'],
      ['An extended warranty on a kettle', 1, 'You can buy another kettle.'],
      ['Hospital bills', 0, 'They can be larger than everything you own.'],
      ['A 15-coin phone case', 1, 'Losing it changes nothing.'],
      ['Your income, when two children depend on it', 0, 'They would need years of it.'],
      ['Damage your car does to other people', 0, 'There is no upper limit to this one, and most countries require cover.'],
    ], 'Ask one question: could I pay for this myself? If yes, skip it. If it could ruin you, insure it.'),
    guess('Where the fees go', 'Out of every 100 coins that people in the United States pay for home insurance, about how many go back out for claims?', [0, 100, 1, 90, ''], [54, 76],
      'About 76 in 2023, 65 in 2024 and 54 in 2025. The rest pays for staff, sales, a reserve for terrible years, and profit. That is the price of sleeping well.'),
  ],

  shares: [
    calc('Which company is bigger?', 'Company B sells for 500 coins a share and has 2 million shares. Company A looks cheap at 10 coins a share.', 'Make company A the bigger one, and keep its price at 50 coins or less.',
      [range('price', 'Price of one A share', 5, 50, 10, 5), range('count', 'Millions of A shares', 5, 200, 20, 5)],
      ({ price, count }) => ({ ok: price * count > 1000, bars: [['Company A', price * count, `${num(price * count)} million`, 'gold'], ['Company B', 1000, '1,000 million', 'blue']], say: `${price} coins times ${count} million shares.` }),
      '{Market cap} is the share price times the number of shares. The price of one share tells you nothing about how big a company is, or whether it is cheap.'),
    guess('Who gets your money?', 'A company first sold its shares two years ago, at its {IPO}. Today you buy some on the exchange for 100 coins. How many of those coins reach the company?', [0, 100, 5, 50, ''], 0,
      'None. You bought from another owner, and the coins went to them. The company was paid at the IPO. To buy you need a {broker}, and in India also a {demat account}, which holds your shares.'),
    sort('Owner or lender?', 'A company can raise money by selling shares or by borrowing. Who gets what?', ['Owner', 'Lender'], [
      ['Votes at the yearly meeting', 0, 'Owners choose who runs the company.'],
      ['Is promised a fixed payment', 1, 'A loan comes with a promise. A share does not.'],
      ['Is paid last if the company closes', 0, 'Everyone else is paid first.'],
      ['Has no limit on how much they can gain', 0, 'If the company grows a hundred times, so does the share.'],
      ['Gets the money back on a set date', 1, 'Loans end. Shares do not.'],
    ], 'Owners take more risk, so they expect more in return. Over long periods shares have usually grown more than bonds, with much deeper falls on the way.'),
  ],

  prices: [
    calc('A small wobble adds up', 'A share that moves 1% on a normal day does not move 250% in a year, because ups and downs partly cancel. The usual yearly swing is about 16 times the daily one.', 'Find the daily swing that makes a normal year swing about 32%.',
      [range('daily', 'Swing on a normal day', 0.5, 5, 0.5, 0.25, '%')],
      ({ daily }) => { const year = daily * Math.sqrt(252); return { ok: Math.abs(year - 32) < 2, bars: [['A normal day', daily, `${num(daily, 2)}%`, 'blue'], ['A normal year', year, `${num(year)}%`, 'gold']], say: year < 20 ? 'About as bumpy as a wide mix of big companies.' : year < 45 ? 'About as bumpy as one ordinary company.' : 'This is the territory of tiny companies and cryptocurrency.' }; },
      'How much a price jumps around is called {volatility}. New, small or unproven companies usually jump more than old, steady ones.'),
    sort('Good news, bad price?', 'Everybody already expects something. Which way does the price usually go when this comes out?', ['Up', 'Down'], [
      ['Profit rose 10%. Everyone expected 20%.', 1, 'Good news, but worse than expected.'],
      ['It lost money, but far less than people feared.', 0, 'Bad news, but better than expected.'],
      ['A big new customer, out of the blue', 0, 'Nobody had counted on it.'],
      ['The boss walks out without warning', 1, 'People dislike not knowing what comes next.'],
      ['Its only rival closes down', 0, 'The rival’s customers need somewhere to go.'],
    ], 'Prices move on surprises. What everybody knows is already in the price. That is why buying after a good headline so often disappoints.'),
    guess('Beating the crowd', 'Professionals pick shares all day for a living. Out of 100 funds that pick big US companies, how many did worse than the plain {index} in 2025?', [0, 100, 1, 40, ''], 79,
      '79 of them, by S&P’s count. Over the 20 years to 2021 it was 90 out of 100 US share funds. A simple {index fund} beats most of them because it costs so little.'),
  ],

  orders: [
    calc('A big order in a quiet share', 'Only 100 shares are for sale at each price: 100, then 101, 102, 104 and 108 coins. A market order eats its way up.', 'Find the order size that pushes your average price above 102.',
      [range('qty', 'Shares you buy', 10, 500, 100, 10)],
      ({ qty }) => { let left = qty, cost = 0; for (const p of BOOK) { const n = Math.min(100, left); cost += n * p; left -= n; } const extra = cost - qty * 100; return { ok: cost / qty > 102, bars: [['Extra, busy share', qty * 0.05, num(qty * 0.05), 'blue'], ['Extra, quiet share', extra, num(extra), 'down']], say: `You pay ${num(cost / qty, 2)} a share on average. The screen said 100.` }; },
      'When a share has many buyers and sellers, it has good {liquidity}. The gap is small and big orders barely move the price. In a quiet share, use a {limit order}.'),
    sort('Which order fits?', 'A {market order} is certain to happen. A {limit order} is certain about the price.', ['Market order', 'Limit order'], [
      ['“I want in right now, whatever it costs.”', 0, 'Speed matters most here.'],
      ['“95 coins, and not one coin more.”', 1, 'The price matters most here.'],
      ['The share hardly trades and the gap is huge', 1, 'A market order here can fill at a shocking price.'],
      ['“Sell today. A few coins either way are fine.”', 0, 'Being sure it happens is worth a few coins.'],
      ['“Buy only if it drops to 80.”', 1, 'It waits, and may never happen.'],
    ], 'A third kind, the {stop order}, waits until the price reaches a level you set, then sells. It limits a loss, but in a sudden fall it can sell for much less than you wanted.'),
    guess('When is it really yours?', 'You press buy and your app says “done”. In the United States and India, how many working days pass before shares and money truly change hands?', [0, 10, 1, 5, ' days'], 1,
      'One working day, written as T+1. This swap is called {settlement}. Until then you have a firm promise.'),
  ],

  charts: [
    calc('Same numbers, more drama', 'A price went from 99 on Monday to 101 on Friday, a rise of 2%. The chart maker decides where the bottom of the chart is.', 'Make the 2% rise look like a doubling.',
      [range('floor', 'The chart starts at', 0, 98, 0)],
      ({ floor }) => ({ ok: floor === 97, bars: [['Monday', 99 - floor, '99', 'blue'], ['Friday', 101 - floor, '101', 'up']], say: `Friday looks ${num((101 - floor) / (99 - floor), 2)} times as tall as Monday.` }),
      'Nobody lied about a single number. Always read the scale at the side before you feel anything about the shape.'),
    calc('Smooth but late', 'A {moving average} is the average of the last few days. The price was 100 for months, then jumped to 120 five days ago.', 'Find an average so slow that it has only reached 105.',
      [range('days', 'Days in the average', 2, 40, 5)],
      ({ days }) => { const avg = 100 + (20 * Math.min(5, days)) / days; return { ok: avg <= 105, bars: [['Price rise', 20, '120', 'blue'], ['Average rise', avg - 100, num(avg, 1), 'gold']], say: days <= 5 ? 'A short average has already caught up.' : `This average is still ${num(120 - avg, 1)} coins behind.` }; },
      'The longer the average, the smoother the line and the later it reacts. It shows where the price has been, not where it is going. The strategy island lets you test whether it helps.'),
    sort('What can a chart tell you?', 'A chart is a record of old prices. Which of these can you read from it?', ['Yes', 'No'], [
      ['How far it fell last year', 0, 'That is exactly what it records.'],
      ['Where it will be next week', 1, 'Nobody can read that from old prices alone.'],
      ['How wildly it usually moves', 0, 'Look at the size of the {candles|candlestick}.'],
      ['Whether the company makes money', 1, 'For that you need its accounts.'],
      ['Whether many people were trading', 0, 'The bars for {volume} show it.'],
    ], '{Volume} is how many shares changed hands. A big move on high volume means many people agreed. On low volume, a few did.'),
  ],

  baskets: [
    calc('Falling prices can help', 'You put in 100 coins every month for five months. The price starts at 10, dips in the middle and ends back at 10.', 'The price ends where it began. Make more than 100 coins anyway.',
      [range('low', 'Lowest price', 2, 10, 10, 0.5)],
      ({ low }) => { const path = [10, (10 + low) / 2, low, (10 + low) / 2, 10], end = path.reduce((s, p) => s + 100 / p, 0) * 10; return { ok: end > 600, bars: [['Paid in', 500, '500', 'blue'], ['Worth at the end', end, num(end), 'gold']], say: `The same 100 coins bought ${num(100 / low)} shares at the lowest price and 10 at the highest.` }; },
      'The same amount every month buys more shares when they are cheap and fewer when they are dear. It only works if the price comes back, which is far more likely for a wide fund than for one company.'),
    guess('One company goes bust', 'Your 100 coins are spread equally over 500 companies. One of them closes and its shares are worth nothing. How many coins did you lose?', [0, 20, 0.2, 10, ''], 0.2,
      'A fifth of one coin. If all 100 had been in that company, you would have lost everything. That is {diversification}.'),
    sort('ETF or mutual fund?', 'Both can hold hundreds of companies. They differ in how you buy them.', ['ETF', 'Mutual fund'], [
      ['You buy it on an exchange, like a share', 0, 'The E stands for exchange.'],
      ['Everyone who orders today gets the same price tonight', 1, 'The fund works out one price a day.'],
      ['Its price moves all through the day', 0, 'It trades like any other share.'],
      ['You can set a limit order for it', 0, 'Limit orders need an exchange.'],
      ['You order 100 coins’ worth straight from the fund company', 1, 'No exchange is involved.'],
    ], 'An {ETF} and a {mutual fund} can own exactly the same companies. Compare the yearly fee first, because that is what follows you for decades.'),
  ],

  mind: [
    calc('How much does losing hurt?', 'We toss a coin. Tails, you lose 100 coins. Heads, you win. For most people, losing feels about twice as strong as winning.', 'Raise the prize until winning feels as good as losing feels bad.',
      [range('win', 'Prize for heads', 0, 300, 100, 10)],
      ({ win }) => ({ ok: win >= 200, bars: [['Joy of winning', win, num(win), 'up'], ['Pain of losing 100', 200, '200', 'down']], say: win > 100 && win < 200 ? 'On average you would make money, and most people still say no.' : win <= 100 ? 'Most people would refuse this bet.' : 'Now most people say yes.' }),
      'Daniel Kahneman and Amos Tversky studied this and called it {loss aversion}. It explains why a small fall can make people do something they regret for years.'),
    sort('A plan or a feeling?', 'Listen to what people say when they trade. Which are plans?', ['Plan', 'Feeling'], [
      ['“I buy the same amount every payday.”', 0, 'Decided once, on a calm day.'],
      ['“Everyone at work owns it.”', 1, 'That is the fear of missing out.'],
      ['“I will sell when it gets back to what I paid.”', 1, 'The market does not know what you paid.'],
      ['“I need this money next year, so I am moving it somewhere calm.”', 0, 'The reason is your life, not the news.'],
      ['“It fell 10% this morning. I have to do something.”', 1, 'You rarely have to do anything.'],
    ], 'Try this test on anything you own: if I had the coins instead, would I buy this today? If not, why am I keeping it?'),
    guess('Good years and bad years', 'Count every calendar year from 1928 to 2025. Out of 100 years, in about how many did big US companies end higher than they began?', [0, 100, 1, 50, ''], 73,
      'About 73 of every 100. On single days it is much closer to a coin toss. So the more often you look, the more red you see, and the more you feel like selling.'),
  ],

  bonds: [
    calc('Same bond, new price', 'This bond pays 5 coins a year, whatever happens. The buyer of the bond decides what to pay for it.', 'Find a price at which the buyer earns 10% a year.',
      [range('price', 'Price you pay', 40, 150, 100, 5)],
      ({ price }) => { const y = 500 / price; return { ok: y >= 10, bars: [['When it was new', 5, '5%', 'blue'], ['At your price', y, `${num(y, 1)}%`, 'gold']], say: `5 coins a year on ${price} coins is ${num(y, 1)}%.` }; },
      'This is the {yield}. When a bond’s price falls its yield rises, because you pay less for the same coins. The two always move in opposite directions.'),
    sort('Who pays more to borrow?', 'Lenders want more interest when they are less sure of being paid back.', ['Low interest', 'High interest'], [
      ['A rich, stable country', 0, 'Almost everyone expects to be paid.'],
      ['A company that nearly failed last year', 1, 'Lenders want a reward for the worry.'],
      ['A borrower rated AAA', 0, 'That is the best grade there is.'],
      ['A borrower rated B', 1, 'Below BBB, bonds are often called junk.'],
    ], 'Agencies grade how likely a borrower is to pay. This {credit rating} runs from AAA down to D. Very high interest is not a gift. It is a warning.'),
    guess('Who gets paid first?', 'A company closes. It owes its lenders 80 coins, and everything it has sells for 60. How many coins do the shareholders get?', [0, 60, 5, 30, ''], 0,
      'Nothing. Lenders come first, and even they lose a quarter of their money. That is one reason bonds are usually calmer than shares, and usually grow more slowly.'),
  ],

  costs: [
    calc('Wait for the line', 'On this island, if you sell within 12 months you pay 20% tax on your gain. After that it is 12.5%. You are sitting on a gain of 1,000 coins.', 'Find the first month in which the lower tax counts.',
      [range('month', 'You sell in month', 1, 24, 6)],
      ({ month }) => { const rate = month > 12 ? 12.5 : 20; return { ok: month === 13, bars: [['You keep', 1000 - rate * 10, num(1000 - rate * 10), 'gold'], ['Tax', rate * 10, num(rate * 10), 'down']], say: month > 13 ? 'The tax is already low. You could have sold sooner.' : `Selling in month ${month} costs ${num(rate * 10)} coins of tax.` }; },
      'India works like this for listed shares, and the lower rate applies to gains above 1.25 lakh rupees a year. In the United States the line is also one year. Rates change, so look them up before you sell.'),
    sort('Does it cost you?', 'Some costs never send a bill. Find them.', ['Costs you', 'Free'], [
      ['The yearly fund fee, taken quietly out of the price', 0, 'You never see it leave, but it does.'],
      ['Holding a share for one more year', 1, 'No trade, no fee, no tax.'],
      ['The gap between the buying and the selling price', 0, 'You pay the {spread} on every round trip.'],
      ['A “no commission” currency swap at a poor rate', 0, 'The cost is hidden inside the rate.'],
      ['Reading the fee table before you buy', 1, 'Probably the best-paid ten minutes of your year.'],
    ], 'Before you buy a fund, look for one number: the {expense ratio}. Below 0.2% is cheap for a wide index fund.'),
    guess('A quiet one percent', 'Your money grows 7% a year for 30 years. A fund takes 1% a year in fees. How much of your final pot does the fee eat?', [0, 60, 1, 5, '%'], [24, 26],
      'About a quarter. The fee is taken every year, and the coins it takes can never grow again.'),
  ],

  traps: [
    calc('The numbers run out', 'A {Ponzi scheme} pays old members with the money of new ones. This one started with 10 people and must double every month to keep its promise.', 'Find the month in which it needs more people than there are on Earth.',
      [range('month', 'Month', 1, 36, 6)],
      ({ month }) => { const people = 10 * 2 ** month; return { ok: people >= 8.2e9, bars: [['People needed', Math.min(people, 1.64e10), people < 1e6 ? num(people) : `${num(people / 1e6)} million`, 'down'], ['People on Earth', 8.2e9, '8,200 million', 'blue']], say: people < 1e6 ? 'It still looks tiny, and everybody is being paid on time.' : 'New people are getting hard to find.' }; },
      'It looks perfect until new people stop joining. Then the payments stop in a single week and nearly everyone loses.'),
    calc('Pump and dump', 'A group quietly buys 1,000 shares at 10 coins. Then the posts begin. You hear about it on day 5 and buy 100 shares at 45.', 'Move time forward until the group has cashed out.',
      [range('day', 'Day', 0, 10, 0)],
      ({ day }) => { const p = PUMP[day], they = day < 7 ? (p - 10) * 1000 : 40000, you = day < 5 ? 0 : (p - 45) * 100; return { ok: day >= 7, bars: [['The group', they, num(they), 'up'], ['You', you, num(you), you < 0 ? 'down' : 'gold']], say: `The price is ${p}. ${day < 3 ? 'Nobody is talking about it.' : day < 5 ? 'Strangers in chat groups call it the next big thing.' : day < 7 ? 'Everyone is buying. Who is selling to them?' : 'The group sold at 50, to people like you.'}` }; },
      'This is a {pump and dump}. It works best with tiny companies, because a little buying moves the price a lot. If a stranger shares a hot tip, ask who is selling.'),
    sort('Trap or fine?', 'Trust your nose. Which of these are warning signs?', ['Trap', 'Probably fine'], [
      ['“Guaranteed 5% every month.”', 0, 'Nobody can promise that. It would be 80% a year.'],
      ['A fund that says you may lose money', 1, 'Honest firms have to say so.'],
      ['You must pay a fee before you can take out your own money', 0, 'A classic. The fee disappears too.'],
      ['A broker you looked up yourself on the regulator’s website', 1, 'Type the address yourself, and check the name matches.'],
      ['“Only today, and only for you.”', 0, 'Hurry is a tool to stop you thinking.'],
    ], 'Before you send money, look the firm up with your country’s regulator, such as the SEC in the United States, SEBI in India or the FCA in the United Kingdom.'),
  ],

  forex: [
    calc('Who likes a weak coin?', 'You sell hats to visitors who pay in shells. When a coin costs fewer shells, your hats look cheap to them. But phones from abroad cost you more.', 'Weaken the coin until you sell half as many hats again.',
      [range('rate', 'Shells for one coin', 50, 150, 100, 2)],
      ({ rate }) => { const hats = 100 * (100 / rate) ** 1.5, phone = 10000 / rate; return { ok: hats >= 150, bars: [['Hats sold', hats, num(hats), 'gold'], ['Price of a foreign phone', phone, num(phone), 'down']], say: rate === 100 ? 'Both start at 100 so you can compare them.' : rate < 100 ? 'Good for the hat maker, bad for the phone buyer.' : 'Phones are cheap now, and hats gather dust.' }; },
      'A weak currency helps people who sell abroad and hurts people who buy from abroad. That is why neighbours argue about it.'),
    guess('The biggest market of all', 'How much money changes hands in the {forex} market every day, in trillions of US dollars? One trillion is a million millions.', [0, 20, 0.5, 2, ' trillion'], [9.5, 9.6],
      'About 9.5 trillion dollars a day in April 2025, by the Bank for International Settlements’ count. Most of it is banks and big funds. A small trader is the smallest fish in this sea.'),
    sort('Your coin gets weaker', 'Each unit of foreign money now buys more of your coins. Who is smiling?', ['Good for you', 'Bad for you'], [
      ['You work abroad and send money home', 0, 'The same pay turns into more coins.'],
      ['You want a laptop made in another country', 1, 'It costs more coins now.'],
      ['You run a hotel for foreign visitors', 0, 'Your island just got cheaper for them.'],
      ['You owe a loan in foreign money', 1, 'Every payment takes more coins.'],
      ['You own shares in foreign companies', 0, 'They are worth more in your own coins.'],
    ], 'Owning a few things in other currencies means one weak coin cannot hurt everything you have. A world fund does this for you.'),
  ],

  books: [
    calc('Thin and fat margins', 'A supermarket keeps 3 coins of every 100 it sells. A software firm keeps 25, and sold 1,000 coins’ worth this month.', 'Find the sales the supermarket needs to earn as much as the software firm.',
      [range('sales', 'Supermarket sales', 1000, 12000, 1000, 100)],
      ({ sales }) => ({ ok: sales * 0.03 >= 250, bars: [['Supermarket profit', sales * 0.03, num(sales * 0.03), 'gold'], ['Software profit', 250, '250', 'blue']], say: `The supermarket sells ${num(sales / 1000, 1)} times as much.` }),
      'The part kept is the {profit margin}. Compare it only between companies in the same line of business. A supermarket with 5% is doing very well.'),
    calc('Rich on paper, broke at the bank', 'A workshop starts with 5,000 coins. It sells 10,000 a month and spends 9,000, so three months bring 3,000 of profit. But its customers pay late.', 'Make this profitable company run out of cash.',
      [range('late', 'Customers pay after', 0, 90, 0, 5, ' days')],
      ({ late }) => { const cash = 8000 - (10000 * late) / 30; return { ok: cash < 0, bars: [['Profit', 3000, '3,000', 'gold'], ['Cash in the bank', cash, num(cash), cash < 0 ? 'down' : 'blue']], say: cash < 0 ? 'Wages are due and the account is empty.' : `Customers owe it ${coins((10000 * late) / 30)}.` }; },
      'Profit is an opinion about a month. Cash is a fact about today. That is why the {cash flow} page exists, and why it is worth reading first.'),
    sort('Which page is it on?', 'The {income statement} covers a whole year. The {balance sheet} covers a single day.', ['Income statement', 'Balance sheet'], [
      ['Sales this year', 0, 'Something that happened over time.'],
      ['Money owed to the bank', 1, 'Something that is true today.'],
      ['Wages paid this year', 0, 'A cost over time.'],
      ['The shop building', 1, 'Something the company owns.'],
      ['Cash in the account tonight', 1, 'A photo of one evening.'],
      ['Profit', 0, 'What is left of the year’s sales.'],
    ], 'Think of the income statement as a film and the balance sheet as a photo. You need both to know what is going on.'),
  ],

  crypto: [
    calc('Why redoing it is so hard', 'To add a block, computers search for a number that makes its fingerprint start with zeros. Every extra zero makes the search 16 times longer.', 'Make the search take more than a million tries.',
      [range('zeros', 'Zeros needed', 1, 7, 2)],
      ({ zeros }) => ({ ok: 16 ** zeros > 1e6, bars: [['One zero fewer', 16 ** (zeros - 1), num(16 ** (zeros - 1)), 'blue'], ['This many zeros', 16 ** zeros, num(16 ** zeros), 'gold']], say: `About ${num(16 ** zeros)} tries for one block.` }),
      'This search is called mining. Bitcoin uses so many computers for it that it burns about as much electricity as a whole country. Many newer chains use other methods that need far less.'),
    sort('Bank or your own wallet?', 'When you hold coins in your own {wallet}, you are the bank. What changes?', ['Bank account', 'Own wallet'], [
      ['A payment to a thief can sometimes be stopped', 0, 'A bank can freeze or reverse a payment.'],
      ['Lose the secret code, lose the money', 1, 'There is no “forgot my password”.'],
      ['Nobody can block your payment', 1, 'Nobody can help you either.'],
      ['Often protected up to a limit if the company fails', 0, 'Deposit schemes cover banks, not wallets.'],
      ['Anyone in the world can look at the list of payments', 1, 'It shows codes instead of names.'],
    ], 'Many people leave their coins with a crypto exchange instead. Then the exchange holds the {private key}. When FTX failed in 2022, its customers were locked out.'),
    guess('How many bitcoins?', 'Bitcoin’s rules put a cap on how many can ever exist. How many million?', [0, 100, 1, 50, ' million'], 21,
      '21 million, and the last one should appear around the year 2140. Being rare does not make a thing valuable by itself. Somebody still has to want it.'),
  ],

  worth: [
    calc('The far, far future', 'A company makes 10 coins a year, growing for ever. You want 8% a year on your money. How much of today’s price comes from the years nobody can see?', 'Find a growth rate where more than three quarters of the value comes after year ten.',
      [range('growth', 'Growth each year', 0, 6, 2, 0.5, '%')],
      ({ growth }) => { const all = (10 * (1 + growth / 100)) / (0.08 - growth / 100), later = all * ((1 + growth / 100) / 1.08) ** 10; return { ok: later / all > 0.75, bars: [['First ten years', all - later, num(all - later), 'blue'], ['Everything after', later, num(later), 'gold']], say: `${num((100 * later) / all)}% of the value is a guess about the distant future.` }; },
      'The later part is called the {terminal value}. The faster the growth you hope for, the more you are paying for years nobody can know.'),
    calc('Room to be wrong', 'You think a company is worth 100 a share. But you could be too hopeful, and it may be worth only 70.', 'Pay a price that is safe even if you were too hopeful.',
      [range('price', 'Price you pay', 50, 120, 100, 5)],
      ({ price }) => ({ ok: price <= 70, bars: [['If you were right', 100 - price, num(100 - price), 100 < price ? 'down' : 'up'], ['If you were too hopeful', 70 - price, num(70 - price), 70 < price ? 'down' : 'up']], say: price > 70 ? 'If you were wrong, you lose.' : 'Even if you were wrong, you do not lose.' }),
      'The gap between price and estimate is your {margin of safety}. Careful investors wait for one, because every estimate is partly a guess.'),
    sort('Bargain or warning?', 'All five have a low {P/E|P/E ratio}, so they look cheap. Why might that be?', ['Maybe a bargain', 'Probably a warning'], [
      ['Profit has been steady for ten years', 0, 'Nothing obvious is broken. Look closer.'],
      ['Its biggest customer just left', 1, 'Next year’s profit will be smaller.'],
      ['It sold a building, and profit doubled for one year', 1, 'You can only sell the building once.'],
      ['The whole market fell in a panic. The company is unchanged.', 0, 'This is what patient buyers wait for.'],
      ['Its main product is about to be banned', 1, 'The price already knows.'],
    ], 'P/E uses last year’s profit, and you are buying the next ones. A cheap share with a shrinking profit is called a value trap.'),
  ],

  leverage: [
    calc('Standing still costs money', 'You have 1,000 coins and borrow 4,000 more at 12% a year. You buy shares, and the price does not move at all.', 'Find the day on which half of your own money is gone.',
      [range('days', 'Days you wait', 0, 730, 0, 10)],
      ({ days }) => { const paid = (4000 * 0.12 * days) / 365, left = 1000 - paid; return { ok: left <= 500, bars: [['Your money', left, num(left), 'gold'], ['Interest paid', paid, num(paid), 'down']], say: `Interest takes ${num(4000 * 0.12 / 365, 2)} coins a day, on weekends too.` }; },
      'With borrowed money, being right is not enough. You must be right soon. {Futures}, {CFDs|CFD} and most {forex} trading have borrowing built in.'),
    calc('The wrong side of a squeeze', 'You sell a share short at 100, hoping it falls. The best case is that it falls to 0 and you win 100.', 'Find the price at which you lose three times the most you could have won.',
      [range('price', 'Price now', 0, 500, 100, 10)],
      ({ price }) => ({ ok: price >= 400, bars: [['Most you can win', 100, '100', 'blue'], ['Your result', 100 - price, num(100 - price), price > 100 ? 'down' : 'up']], say: price > 250 ? 'Short sellers are rushing to buy back, and that pushes the price higher still.' : price > 100 ? 'You are losing. There is no ceiling above you.' : 'So far, so good.' }),
      'When many short sellers rush to buy back at once, the price shoots up. This is a {short squeeze}. A buyer can lose only what they paid. A short seller can lose any amount.'),
    guess('How many of them lose?', '{CFDs|CFD} let small investors bet with borrowed money. In 2018 the European regulator counted. Out of 100 accounts, how many lost money?', [0, 100, 1, 50, ''], [74, 89],
      'Between 74 and 89, depending on the firm. Since then firms in the European Union must print their own number in every advert. Look for it in the small text.'),
  ],

  futures: [
    guess('The day oil went below zero', 'On 20 April 2020 nobody was driving, and every oil tank was full. Whoever held the May contract would soon receive real barrels. Where did the price of one barrel end that day?', [-60, 60, 1, 20, ' dollars'], -38,
      'At minus 37.63 dollars. Holders paid other people to take the oil off their hands. A {futures|futures} contract is a real duty, and an end date is a real date.'),
    sort('Removing a risk or taking one?', 'Every deal has two sides. Who is making their life safer?', ['Removing a risk', 'Taking a risk'], [
      ['An airline fixes the price of next year’s fuel', 0, 'It can now plan its ticket prices.'],
      ['A student bets on gold with borrowed money', 1, 'Nothing in their life depends on gold until now.'],
      ['A farmer sells the harvest before it grows', 0, 'He gives up the chance of more to be sure of enough.'],
      ['A fund thinks tea will rise and buys', 1, 'It is paid only if it is right.'],
      ['An exporter fixes next year’s exchange rate', 0, 'It sells hats, and does not want to guess currencies.'],
    ], 'Both sides are needed. The farmer wants to be rid of a risk with a {hedge}, and somebody has to be willing to carry it.'),
    calc('Choose a size you can survive', 'You control tea worth 2,000 coins. Prices like this can fall 20% in a bad month.', 'Hold enough of your own money to lose no more than a fifth of it.',
      [range('cash', 'Your own money', 500, 5000, 500, 100)],
      ({ cash }) => ({ ok: 400 / cash <= 0.2, bars: [['Before the fall', cash, num(cash), 'blue'], ['After the fall', cash - 400, num(cash - 400), 'gold']], say: `The fall takes 400 coins, which is ${num(40000 / cash)}% of what you had.` }),
      'The size of a bet matters more than being right. Professionals decide how much they can lose before they decide what to buy.'),
  ],

  options: [
    calc('Melting like ice', 'This option lets you buy at 100, and the share costs 100 today. The price of the share never moves. Only time passes.', 'Find the day when half of the option’s value has melted away.',
      [range('days', 'Days left', 1, 90, 90)],
      ({ days }) => { const at = (d) => option({ spot: 100, strike: 100, days: d, vol: 30 }).value, was = at(90), now = at(days); return { ok: Math.abs(now / was - 0.5) < 0.04, bars: [['With 90 days left', was, num(was, 2), 'blue'], ['Worth now', now, num(now, 2), 'gold']], say: `It loses ${num(at(days) - at(days - 1), 3)} coins in the next day.` }; },
      'The melting speeds up near the end. Traders call the daily loss theta, one of {the Greeks|Greeks}. Another, delta, says how much the option moves when the share moves by 1.'),
    sort('A choice or a duty?', 'Buying an option and selling one are very different things.', ['Has a choice', 'Has a duty'], [
      ['You bought a call', 0, 'You may use it or throw it away.'],
      ['You sold a call', 1, 'If the buyer wants the shares, you must deliver.'],
      ['You bought a put', 0, 'You may sell at the agreed price, or not.'],
      ['You sold a put', 1, 'If the buyer wants to sell, you must buy.'],
      ['You signed a futures contract', 1, 'Both sides must go through with it.'],
    ], 'A buyer can lose only the fee. A seller collects the fee and can lose many times more. “Easy income from selling options” leaves that part out.'),
    guess('Who wins this game?', 'India has one of the busiest options markets on Earth. Out of 100 individual futures and options traders there, how many lost money between the 2022 and 2024 financial years?', [0, 100, 1, 50, ''], 93,
      '93 of them, in a count by India’s regulator, SEBI. Real prices also jump in ways the textbook {Black-Scholes|Black-Scholes model} formula leaves out.'),
  ],

  mixing: [
    calc('Your mix drifts', 'You start with 60 coins in shares and 40 in bonds. Bonds grow 4%. You do not touch anything.', 'Find the rise in shares that pushes them to 70% of your money.',
      [range('up', 'Shares move', -40, 120, 0, 5, '%')],
      ({ up }) => { const s = 60 * (1 + up / 100), b = 41.6, part = (100 * s) / (s + b); return { ok: part >= 70, bars: [['Shares', part, `${num(part)}%`, 'gold'], ['Bonds', 100 - part, `${num(100 - part)}%`, 'blue']], say: part > 62 ? 'You now carry more risk than you chose.' : part < 58 ? 'You now carry less risk than you chose.' : 'Close to your plan.' }; },
      'Selling some of what grew and buying what did not, to get back to your plan, is called {rebalancing}. Once a year is plenty.'),
    calc('Growth per bump', 'Take the growth above a safe 3% and divide it by how bumpy the ride is. A higher score means you were paid better for each bump.', 'Score at least 0.5 without hoping for more than 8% growth.',
      [range('growth', 'Growth each year', 2, 12, 8, 0.5, '%'), range('bumps', 'Bumpiness', 4, 30, 16, 1, '%')],
      ({ growth, bumps }) => { const s = score(growth, bumps); return { ok: s >= 0.5 && growth <= 8, bars: [['Your mix', s, num(s, 2), s < 0 ? 'down' : 'gold'], ['Bonds alone', score(4, 6), num(score(4, 6), 2), 'blue']], say: growth > 8 ? 'That is a lot of hope. Try with less growth.' : `${num(growth - 3, 1)} of extra growth for ${bumps} of bumps.` }; },
      'This is the {Sharpe ratio}. It is easy to raise by mixing things that do not fall together, and hard to raise by picking better shares.'),
    sort('Do they fall together?', 'Suppose you own shares in many big companies. What usually happens to these when your shares fall?', ['Falls too', 'Often goes its own way'], [
      ['A second fund of big companies', 0, 'It owns the same things under another name.'],
      ['Gold', 1, 'Often, though never for certain.'],
      ['Shares in the company you work for', 0, 'And your job may be at risk at the same time.'],
      ['Government bonds', 1, 'Often. In 2022 both fell together, so it is not a law.'],
    ], 'The island assumes yearly growth of 8% for shares, 4% for bonds and 5% for gold, with bumpiness of 16%, 6% and 15%. Real numbers change, and in a panic more things fall together.'),
  ],

  testing: [
    calc('Try enough rules and one will win', 'Take rules that are pure nonsense. Each one still has a 5% chance of looking brilliant by luck.', 'Find how many rules make a lucky “winner” more likely than not.',
      [range('rules', 'Rules you try', 1, 100, 1)],
      ({ rules }) => { const p = 100 * (1 - 0.95 ** rules); return { ok: p > 50, bars: [['Chance of a fake winner', p, `${num(p)}%`, 'down'], ['A coin toss', 50, '50%', 'blue']], say: rules === 1 ? 'One rule, tested once. This is honest.' : `You tried ${rules} rules. Did you tell anyone about the ones that failed?` }; },
      'This is {overfitting}. Build a rule on one stretch of data, then check it once on another it has never seen. If it only works on the first, it learned the noise.'),
    calc('The cost of being busy', 'Your rule really works. It gains 0.2% on an average trade, before costs.', 'Find the cost for each trade that eats the whole gain.',
      [range('cost', 'Cost of one trade', 0, 0.4, 0, 0.05, '%'), range('trades', 'Trades a year', 10, 250, 100, 10)],
      ({ cost, trades }) => { const net = trades * (0.2 - cost); return { ok: net < 1e-9, bars: [['Before costs', trades * 0.2, pct(trades * 0.2), 'blue'], ['After costs', net, pct(net), net < -1e-9 ? 'down' : 'gold']], say: `${trades} trades a year at ${num(cost, 2)}% each cost you ${num(trades * cost, 1)}%.` }; },
      '{Day trading} competes with firms that have faster computers and cheaper trades. Studies in several countries find that most day traders lose money.'),
    sort('Honest test or fooling yourself?', 'A rule made 40% a year in a test. How was the test done?', ['Honest', 'Fooling yourself'], [
      ['Checked on years the rule had never seen', 0, 'The best single thing you can do.'],
      ['Companies that went bust were left out', 1, 'Of course the survivors look good.'],
      ['Every fee was counted', 0, 'Many good rules stop working right here.'],
      ['Tried 500 settings and kept the best one', 1, 'Luck guarantees that one looks great.'],
      ['Buys in the morning using that evening’s price', 1, 'It is peeking at the future.'],
    ], 'The last check is {paper trading}: run the rule on live prices with pretend money for a few months. The trading floor here is a place to do it.'),
  ],
};
