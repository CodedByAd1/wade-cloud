// The privacy, terms and credits pages. When the server starts to store something new, say so here.
// `site` holds what the owner filled in: { owner, country, contact, host }, each one empty until then. `site.turso` says whether Turso holds the database.
const CHANGED = '25 December 2026';
const TOP = `<p class="quiet">Last changed on ${CHANGED}</p>`;
const link = (url, text) => `<a href="${url}" rel="noopener" target="_blank">${text}</a>`;
const contact = ({ contact }) => (contact ? `Write to <a href="mailto:${contact}">${contact}</a>.` : 'The contact address for this site is not set up yet.');
const owner = ({ owner, country }) => (owner && country ? `Wade is run by ${owner} in ${country}. That is who “we” means here.` : 'The name and country of the person who runs this site are not set up yet.');

// Every real number in the lessons and dives, and who counted it
const SOURCES = [
  ['inflation', 'Central banks aim for 2% in the United States and the euro area, and 4% in India', ['https://www.federalreserve.gov/faqs/economy_14400.htm', 'Federal Reserve'], ['https://www.ecb.europa.eu/mopo/strategy/pricestab/html/index.en.html', 'European Central Bank'], ['https://www.rbi.org.in/scripts/bs_viewbulletin.aspx?Id=24174', 'Reserve Bank of India']],
  ['saving', 'How much of a bank account is protected', ['https://www.fdic.gov/resources/deposit-insurance/understanding-deposit-insurance', 'FDIC, United States'], ['https://finance.ec.europa.eu/banking/banking-regulation/deposit-guarantee-schemes_en', 'European Commission']],
  ['insurance', 'How much of what people pay for home insurance goes to claims', ['https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/03/spectacular-p-and-c-statutory-profitability-may-prove-fleeting', 'S&amp;P Global, 2025'], ['https://www.spglobal.com/market-intelligence/en/news-insights/research/2024-us-pc-statutory-underwriting-results-from-famine-to-feast', 'S&amp;P Global, 2023 and 2024']],
  ['prices', 'How many funds do worse than the index', ['https://www.spglobal.com/spdji/en/spiva/article/spiva-us-year-end-2025/', 'S&amp;P, 2025'], ['https://www.spglobal.com/spdji/en/spiva/article/spiva-us-year-end-2021', 'S&amp;P, 2021']],
  ['orders', 'Shares and money change hands after one working day', ['https://www.sec.gov/news/press-release/2024-62', 'SEC, United States'], ['https://www.business-standard.com/article/economy-policy/us-follows-india-s-lead-to-a-shorter-t-1-trade-settlement-cycle-123021600923_1.html', 'Business Standard, India']],
  ['mind', 'How many years ended higher, 1928 to 2025', ['https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html', 'Aswath Damodaran, New York University']],
  ['costs', 'Tax on shares sold before and after a year', ['https://taxguru.in/income-tax/sold-listed-shares-inr-3-lakh-profit-ltcg-taxed-now.html', 'TaxGuru, India'], ['https://www.irs.gov/taxtopics/tc409', 'IRS, United States']],
  ['forex', 'Money traded every day in April 2025', ['https://www.bis.org/publ/qtrpdf/r_qt2512b.htm', 'Bank for International Settlements']],
  ['crypto', 'The limit of 21 million, the big falls, the electricity and the end of FTX', ['https://www.coindesk.com/learn/what-happens-when-all-bitcoin-are-mined/', 'CoinDesk'], ['https://www.bankrate.com/investing/biggest-bitcoin-crashes-in-history', 'Bankrate'], ['https://www.jbs.cam.ac.uk/2025/cambridge-study-sustainable-energy-rising-in-bitcoin-mining/', 'University of Cambridge'], ['https://www.justice.gov/usao-sdny/pr/samuel-bankman-fried-sentenced-25-years-prison', 'US Department of Justice']],
  ['leverage', 'Between 74 and 89 of 100 CFD accounts lose money', ['https://www.esma.europa.eu/node/84933', 'European Securities and Markets Authority']],
  ['futures', 'Oil below zero on 20 April 2020', ['https://cftc.gov/media/5296/InterimStaffReportNYMEX_WTICrudeOil/download', 'CFTC, United States']],
  ['options', '93 of 100 futures and options traders in India lost money', ['https://www.sebi.gov.in/media-and-notifications/press-releases/sep-2024/updated-sebi-study-reveals-93-of-individual-traders-incurred-losses-in-equity-fando-between-fy22-and-fy24-aggregate-losses-exceed-1-8-lakh-crores-over-three-years_86906.html', 'SEBI']],
  ['mixing', 'Shares and government bonds both fell in 2022', ['https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html', 'Aswath Damodaran, New York University']],
  ['testing', 'Most day traders lose money', ['https://faculty.haas.berkeley.edu/odean/papers/day%20traders/Day%20Trading%20Skill%20110523.pdf', 'A study of Taiwan'], ['https://ideas.repec.org/p/fgv/eesptd/525.html', 'A study of Brazil']],
];

export const PAGES = {
  privacy: ['Privacy', (site) => `${TOP}
    <p class="lead">You can use all of Wade without an account. We only store what it needs to work. There are no ads and no trackers, and we never sell your data.</p>
    <h2>Who we are</h2>
    <p>${owner(site)} ${contact(site)}</p>
    <h2>What our server stores, and why</h2>
    <ul>
      <li><b>Your progress.</b> Finished islands, open chests, missed questions, pretend trades, whether you finished the 20-year game and the day of your last visit. It belongs to a random number in a cookie, not to your name. We need it to carry on where you stopped.</li>
      <li><b>If you sign in,</b> your email address and when you accepted the terms. With Google, also the ID that Google gives your account. We need these to give you an account. We never see your password, and we do not ask Google for your name, photo or contacts.</li>
      <li><b>If you ask for a sign-in code,</b> your email address, your internet address (IP) and a scrambled copy of the code. We use them to stop people from flooding mailboxes with codes.</li>
    </ul>
    <p>In the words of European law, the first two are needed for a contract with you, and the third is our legitimate interest in keeping sign-in safe. You do not have to give us your email. Without it you just cannot have an account. No computer makes decisions about you.</p>
    <h2>How long we keep it</h2>
    <ul>
      <li>Progress without an account is deleted a year after your last visit.</li>
      <li>An account and its progress stay until you delete them.</li>
      <li>Sign-in codes and internet addresses are deleted within two days.</li>
    </ul>
    <h2>What stays in your browser</h2>
    <p>Your name, your goal, your own numbers, a 20-year game in progress and the sound settings. Wade never sends these to the server. They stay after you sign out, so delete them if you share this device.</p>
    <h2>Cookies</h2>
    <p>Wade only sets cookies it needs to work. One remembers your progress for a year after your last visit. One keeps you signed in for 90 days. Signing in with Google uses two more, for ten minutes at most.</p>
    <h2>Who else is involved</h2>
    <ul>
      <li>${site.host ? `${site.host}, whose` : 'The hosting company, whose'} computers run Wade. It may keep its own short list of visits, with internet addresses.</li>
      ${site.turso ? '<li>Turso, part of Supabase, whose computers hold our database: your progress and, if you have one, your account. It can bring back older versions for one day, in case something breaks.</li>' : '' /* one day on the free plan, longer on a paid one */}
      <li>The email service that delivers your sign-in code. It may keep its own record of that message.</li>
      <li>Google, if you choose to sign in with it.</li>
    </ul>
    <p>They may work in other countries than yours. We give your data to nobody else, unless the law makes us.</p>
    <h2>Your rights</h2>
    <p>The delete button on <a href="#/account">the account page</a> removes everything from our server and from this browser, ${site.turso ? 'straight away. Turso’s older versions are gone a day later.' : 'straight away and for good.'} It works without an account too.</p>
    <p>You can also ask us for a copy of your data, to correct it, to delete it, or to stop using it. We answer within 30 days. If you are not happy with the answer, you can complain to the data protection authority of your country.</p>
    <p>If your account data ever leaks, we will tell you by email.</p>
    <h2>If you are under 18</h2>
    <p>Accounts are only for people aged 18 or older. You can learn everything here without one. If someone under 18 has made an account, tell us and we will delete it.</p>`],

  terms: ['Terms', (site) => `${TOP}
    <p class="lead">Wade teaches how money works. It does not tell you what to do with yours.</p>
    <h2>Who we are</h2>
    <p>${owner(site)} ${contact(site)}</p>
    <h2>Who can use Wade</h2>
    <p>Anyone can learn here without an account. To have an account you must be 18 or older. Each time you sign in, you say that you are, and that you accept the terms on this page.</p>
    <h2>Not financial advice</h2>
    <p>Everything here is general education. Nothing on this site is a suggestion to buy, sell, borrow or invest, and nobody here acts as your adviser. Talk to a qualified adviser before you make a big decision with real money.</p>
    <h2>Pretend money</h2>
    <p>The companies, prices and news are made up. Doing well on the trading floor or in the 20-year game does not mean you would do well with real money. The page with your own numbers does simple sums, not predictions.</p>
    <h2>Your account</h2>
    <p>Anyone who can read your email can sign in as you, so keep your mailbox safe.</p>
    <h2>Please do not</h2>
    <p>Try to get into other people’s accounts, or break or overload the site. We may delete an account that does.</p>
    <h2>No promises</h2>
    <p>We try to keep Wade correct and running, but we cannot promise that it always is. It may change or stop.</p>
    <h2>If something goes wrong</h2>
    <p>As far as the law allows, we are not responsible for money you lose through a decision about real money, or for loss because Wade was wrong or not available. This does not take away any right that the law says you always keep.</p>
    ${site.country ? `<h2>Which law applies</h2>
    <p>The law of ${site.country}. If you live somewhere else, you also keep the protection that the consumer law of your own country gives you.</p>` : ''}
    <h2>Credits</h2>
    <p>See <a href="#/credits">who made the parts of Wade and where its numbers come from</a>.</p>`],

  credits: ['Credits and sources', () => `
    <h2>Made with</h2>
    <ul>
      <li>${link('https://polyhaven.com', 'Poly Haven')} for the scanned models, ground and sky. They are free for everyone (CC0).</li>
      <li>${link('https://threejs.org', 'three.js')} for the 3D, under the ${link('/vendor/three/LICENSE', 'MIT license')}.</li>
      <li>The font Gabarito by the Gabarito Project Authors, under the ${link('/vendor/fonts/gabarito/LICENSE', 'SIL Open Font License')}.</li>
      <li>The font Atkinson Hyperlegible Next by the Atkinson Hyperlegible Next Project Authors, under the ${link('/vendor/fonts/atkinson-hyperlegible-next/LICENSE', 'SIL Open Font License')}.</li>
    </ul>
    <h2>Where the real numbers come from</h2>
    <p>Most of Wade is made up so that ideas stay simple. These numbers are real. We last looked them up on ${CHANGED}, and rates and limits change, so check them before you use them.</p>
    <ul>${SOURCES.map(([id, what, ...links]) => `
      <li><a href="#/${id}/deep">${what}</a>. ${links.map(([url, name]) => link(url, name)).join(', ')}.</li>`).join('')}
    </ul>`],
};
