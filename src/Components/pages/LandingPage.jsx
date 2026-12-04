import "./styles/LandingPage.css";

import { useState } from "react";

import { Link } from "react-router-dom";

import ThemeToggle from "../Theme/ThemeToggle";

import subscriptionPlans from "./subscriptionPlans";

import PaymentTrustMessage from "./PaymentTrustMessage";

import BrandLogo from "../Brand/BrandLogo";



/* =========================================================

   FEATURES SHOWCASE

   Reuses the hero phone classes so every screen matches the

   phone in the hero section.

========================================================= */



const PhoneHeader = ({ small, title }) => (

    <div className="mobile-app-header">

        <div>

            <small>{small}</small>

            <strong>{title}</strong>

        </div>

        <div className="mobile-profile">J</div>

    </div>

);



const PhoneNavItem = ({ glyph, label, on }) => (

    <div className={`mobile-nav-item${on ? " active" : ""}`}>

        <span>{glyph}</span>

        <small>{label}</small>

    </div>

);



const PhoneNav = ({ active }) => (

    <div className="mobile-bottom-nav">

        <PhoneNavItem glyph="⌂" label="Home" on={active === "home"} />

        <PhoneNavItem glyph="↕" label="Activity" on={active === "activity"} />

        <div className="mobile-add-button">+</div>

        <PhoneNavItem glyph="◔" label="Analytics" on={active === "analytics"} />

        <PhoneNavItem glyph="◎" label="Accounts" on={active === "accounts"} />

    </div>

);



const PhoneTx = ({ letter, kind, name, meta, amount }) => (

    <div className="mobile-transaction">

        <div className={`mobile-transaction-icon ${kind}-icon`}>{letter}</div>

        <div className="mobile-transaction-info">

            <strong>{name}</strong>

            <small>{meta}</small>

        </div>

        <b className={`${kind}-text`}>{amount}</b>

    </div>

);



const PhoneChart = () => (

    <div className="mobile-chart">

        <div className="mobile-chart-grid">

            <span></span><span></span><span></span><span></span>

        </div>

        <div className="mobile-chart-line">

            <span></span><span></span><span></span><span></span><span></span><span></span><span></span>

        </div>

        <div className="mobile-chart-labels">

            <span>01</span><span>05</span><span>10</span><span>15</span><span>20</span><span>25</span><span>30</span>

        </div>

    </div>

);



const PhoneCategory = ({ name, amount, width }) => (

    <div className="fs-category">

        <div className="fs-category-label">

            <span>{name}</span>

            <strong>{amount}</strong>

        </div>

        <div className="fs-track"><span style={{ width }} /></div>

    </div>

);



const FEATURE_SCREENS = {

    dashboard: (

        <>

            <PhoneHeader small="Overview" title="Financial dashboard" />

            <div className="mobile-balance-card">

                <div className="mobile-balance-top">

                    <span>Total balance</span>

                    <span className="mobile-balance-menu">•••</span>

                </div>

                <strong>₦167,420.50</strong>

                <div className="mobile-balance-change">↑ ₦7,680.50 vs. prior period</div>

            </div>

            <div className="mobile-summary">

                <div className="mobile-stat">

                    <span>Income</span>

                    <strong className="income-text">₦286,740.50</strong>

                    <small>This month</small>

                </div>

                <div className="mobile-stat">

                    <span>Expenses</span>

                    <strong className="expense-text">₦119,320.00</strong>

                    <small>This month</small>

                </div>

            </div>

            <div className="mobile-chart-card">

                <div className="mobile-card-header">

                    <div>

                        <small>Spending overview</small>

                        <strong>₦119,320.00</strong>

                    </div>

                    <span>This month</span>

                </div>

                <PhoneChart />

            </div>

        </>

    ),



    transactions: (

        <>

            <PhoneHeader small="All activity" title="Transactions" />

            <div className="mobile-transactions">

                <div className="mobile-transactions-header">

                    <div>

                        <small>This month</small>

                        <strong>Activity</strong>

                    </div>

                    <span>5 entries</span>

                </div>

                <PhoneTx letter="S" kind="income" name="Salary payment" meta="Income · Today" amount="+₦201,990" />

                <PhoneTx letter="F" kind="expense" name="Food and groceries" meta="Food · Yesterday" amount="-₦32,480" />

                <PhoneTx letter="I" kind="expense" name="Internet subscription" meta="Bills · Yesterday" amount="-₦11,999" />

                <PhoneTx letter="C" kind="income" name="Client payment" meta="Income · Monday" amount="+₦84,750" />

                <PhoneTx letter="T" kind="expense" name="Transport" meta="Travel · Sunday" amount="-₦4,260" />

            </div>

        </>

    ),



    accounts: (

        <>

            <PhoneHeader small="All accounts" title="Connected accounts" />

            <div className="mobile-balance-card">

                <div className="mobile-balance-top">

                    <span>Total recorded balance</span>

                    <span className="mobile-balance-menu">•••</span>

                </div>

                <strong>₦453,300.00</strong>

                <div className="mobile-balance-change">3 accounts added</div>

            </div>

            <div className="mobile-transactions">

                <div className="mobile-transactions-header">

                    <div>

                        <small>Your accounts</small>

                        <strong>Balances</strong>

                    </div>

                </div>

                <PhoneTx letter="G" kind="neutral" name="GTBank" meta="Bank account" amount="₦284,500" />

                <PhoneTx letter="A" kind="neutral" name="Access Bank" meta="Bank account" amount="₦126,800" />

                <PhoneTx letter="C" kind="neutral" name="Cash records" meta="Manual entries" amount="₦42,000" />

                <div className="fs-add-row">+ Add an account</div>

            </div>

        </>

    ),



    assistant: (

        <>

            <PhoneHeader small="Preview" title="FinTrack assistant" />

            <div className="fs-chat">

                <div className="fs-msg fs-msg-user">Where did most of my money go this month?</div>

                <div className="fs-msg fs-msg-ai">

                    Bills were your largest category at ₦43,665, about 37% of your

                    recorded spending.

                    <div className="fs-track"><span style={{ width: "37%" }} /></div>

                </div>

            </div>

            <div className="fs-input">Ask about your finances...</div>

        </>

    ),



    business: (

        <>

            <PhoneHeader small="Business" title="This month" />

            <div className="mobile-balance-card">

                <div className="mobile-balance-top">

                    <span>Profit</span>

                    <span className="mobile-balance-menu">•••</span>

                </div>

                <strong>₦513,500.00</strong>

                <div className="mobile-balance-change">Sales less expenses</div>

            </div>

            <div className="mobile-summary">

                <div className="mobile-stat">

                    <span>Sales</span>

                    <strong className="income-text">₦840,000</strong>

                    <small>This month</small>

                </div>

                <div className="mobile-stat">

                    <span>Expenses</span>

                    <strong className="expense-text">₦326,500</strong>

                    <small>This month</small>

                </div>

            </div>

            <div className="mobile-chart-card">

                <div className="mobile-card-header">

                    <div>

                        <small>Cash flow</small>

                        <strong>Money in</strong>

                    </div>

                    <span>Monthly</span>

                </div>

                <div className="fs-bars">

                    {[38, 56, 47, 72, 88, 96].map((h, i) => (

                        <span key={i} style={{ height: `${h}%` }} />

                    ))}

                </div>

            </div>

        </>

    ),



    reports: (

        <>

            <PhoneHeader small="This month" title="Reports" />

            <div className="mobile-chart-card">

                <div className="mobile-card-header">

                    <div>

                        <small>Recorded expenses</small>

                        <strong>₦119,320.00</strong>

                    </div>

                    <span>By category</span>

                </div>

                <div className="fs-categories">

                    <PhoneCategory name="Bills" amount="₦43,665" width="37%" />

                    <PhoneCategory name="Food" amount="₦32,480" width="27%" />

                    <PhoneCategory name="Shopping" amount="₦24,915" width="21%" />

                    <PhoneCategory name="Transport" amount="₦18,260" width="15%" />

                </div>

            </div>

            <div className="mobile-stat fs-note">

                <span>Summary</span>

                <small>Bills and food make up about two thirds of this month's spending.</small>

            </div>

        </>

    ),

};



const FEATURE_LIST = [

    {

        id: "dashboard",

        name: "Financial dashboard",

        summary: "See your entire financial picture.",

        description:

            "Your balance, income and expenses in one view. Compare what came in against what went out, so you know where you stand without adding anything up yourself.",

        points: [

            "Total balance across your recorded finances",

            "Income and expenses side by side",

            "Money movement across the month",

        ],

        nav: "home",

    },

    {

        id: "transactions",

        name: "Smart transaction tracking",

        summary: "Keep income and expenses organised.",

        description:

            "Record every payment and sort it by category and date. When you need to check something, you find it in one list instead of digging through different records.",

        points: [

            "Income and expenses in one list",

            "Category and date on every entry",

            "Add entries manually at any time",

        ],

        nav: "activity",

    },

    {

        id: "accounts",

        name: "Connected accounts",

        summary: "Bring multiple accounts together.",

        description:

            "Keep your bank accounts and cash in one place. Add supported accounts, or record cash by hand. Bank linking is optional, so you choose what to connect.",

        points: [

            "Several accounts, one total balance",

            "Manual records for cash",

            "Bank linking is optional",

        ],

        nav: "accounts",

    },

    {

        id: "assistant",

        name: "AI financial assistant",

        summary: "Ask questions and understand your money.",

        description:

            "Ask about your money in plain language and get answers drawn from your own records. This feature is still being built, so what you see here is a preview.",

        points: [

            "Ask in everyday language",

            "Explore your spending patterns",

            "Answers come from your records",

        ],

        nav: "analytics",

        soon: true,

    },

    {

        id: "business",

        name: "Business finance",

        summary: "Track sales, expenses and profit.",

        description:

            "Keep business income and expenses apart from your personal spending. See what you sold, what it cost to run, and what is left at the end of the month.",

        points: [

            "Track sales and business expenses",

            "Review cash flow over time",

            "Keep business records in one place",

        ],

        nav: "home",

    },

    {

        id: "reports",

        name: "Reports and insights",

        summary: "Make decisions using your financial data.",

        description:

            "See which categories take most of your money and how your spending changes. Use the numbers to decide what to cut and what to keep.",

        points: [

            "Spending broken down by category",

            "A clear view of changes over time",

            "Short summaries of what the numbers show",

        ],

        nav: "analytics",

    },

];



const FeatureCheck = () => (

    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">

        <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

    </svg>

);



const FeatureShowcase = () => {

    const [activeId, setActiveId] = useState(FEATURE_LIST[0].id);

    const active = FEATURE_LIST.find(f => f.id === activeId);



    return (

        <section className="fs-section" id="features" aria-labelledby="features-title">

            <div className="landing-container">

                <div className="fs-head">

                    <h2 id="features-title">What you can do with FinTrack</h2>

                    <span className="fs-double-rule" aria-hidden="true"></span>

                    <p>Six tools for keeping track of your money. Pick one to open it.</p>

                </div>



                <div className="fs-grid">

                    <ul className="fs-list">

                        {FEATURE_LIST.map(f => {

                            const isActive = f.id === activeId;

                            return (

                                <li key={f.id}>

                                    <button

                                        type="button"

                                        className={`fs-row${isActive ? " is-active" : ""}`}

                                        aria-expanded={isActive}

                                        aria-controls={`fs-detail-${f.id}`}

                                        onClick={() => setActiveId(f.id)}

                                    >

                                        <span className="fs-row-name">{f.name}</span>

                                        <span className="fs-row-summary">{f.summary}</span>

                                    </button>

                                    {isActive && (

                                        <div className="fs-detail" id={`fs-detail-${f.id}`}>

                                            <p>{f.description}</p>

                                            <ul>

                                                {f.points.map(point => (

                                                    <li key={point}><FeatureCheck />{point}</li>

                                                ))}

                                            </ul>

                                        </div>

                                    )}

                                </li>

                            );

                        })}

                    </ul>



                    <div className="fs-stage">

                        <svg className="fs-rules" aria-hidden="true" focusable="false">

                            <defs>

                                <pattern id="fs-rule" width="10" height="30" patternUnits="userSpaceOnUse">

                                    <line x1="0" y1="29.5" x2="10" y2="29.5" stroke="rgba(255,255,255,0.06)" />

                                </pattern>

                            </defs>

                            <rect width="100%" height="100%" fill="url(#fs-rule)" />

                            <line x1="44" y1="0" x2="44" y2="100%" stroke="rgba(99,102,241,0.5)" />

                        </svg>



                        <div className="fs-tags">

                            {active.soon && <span className="fs-tag">Coming soon</span>}

                            <span className="fs-tag">Sample data</span>

                        </div>



                        <div className="fs-phone" role="img" aria-label={`Sample ${active.name.toLowerCase()} screen`}>

                            <div className="phone-frame">

                                <div className="phone-speaker"></div>

                                <div className="phone-screen" key={active.id}>

                                    {FEATURE_SCREENS[active.id]}

                                    <PhoneNav active={active.nav} />

                                </div>

                            </div>

                        </div>

                    </div>

                </div>

            </div>

        </section>

    );

};



const LandingPage = () => {

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [businessAudience, setBusinessAudience] = useState(false);

    const closeMobileMenu = () => setMobileMenuOpen(false);

    return (

        <div className="fintrack-landing">

            {/* NAVBAR */}

            <header className="landing-navbar">

                <div className="landing-container nav-inner">



                    <div>

                        <a href="#" className="home-brand">

                            <BrandLogo alt="FinTrack home" />

                        </a>

                    </div>



                    <nav className="desktop-nav">

                        <a href="#features">Features</a>

                        <a href="#business">For Business</a>

                        <a href="#banks">Bank Linking</a>

                        <a href="#how-it-works">How It Works</a>

                        <Link to="/plans">Pricing</Link>

                    </nav>



                    <nav id="landing-mobile-nav" className={`mobile-nav${mobileMenuOpen ? " is-open" : ""}`} aria-label="Mobile navigation" aria-hidden={!mobileMenuOpen}>

                        <a href="#features" onClick={closeMobileMenu}>Features</a>

                        <a href="#business" onClick={closeMobileMenu}>For Business</a>

                        <a href="#banks" onClick={closeMobileMenu}>Bank Linking</a>

                        <a href="#how-it-works" onClick={closeMobileMenu}>How It Works</a>

                        <Link to="/plans" onClick={closeMobileMenu}>Pricing</Link>

                        <Link to="/plans?plan=free" className="nav-cta mobile-nav-cta" onClick={closeMobileMenu}>Get Started</Link>

                    </nav>



                    <div className="nav-actions">

                        <ThemeToggle className="landing-theme-toggle" />

                        <button

                            type="button"

                            className="mobile-menu-toggle"

                            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}

                            aria-expanded={mobileMenuOpen}

                            aria-controls="landing-mobile-nav"

                            onClick={() => setMobileMenuOpen(open => !open)}

                        >

                            <span></span><span></span><span></span>

                        </button>

                        <Link to="/auth?mode=login" className="login-link">

                            Log in

                        </Link>



                        <Link to="/plans?plan=free" className="nav-cta">

                            Get Started

                        </Link>

                    </div>

                </div>

            </header >



            <main>

                {/* HERO */}

                <section className="hero-section">

                    <div className="hero-orb orb-one"></div>

                    <div className="hero-orb orb-two"></div>



                    <div className="landing-container hero-grid">

                        <div className="hero-content">

                            <div className="hero-badge">

                                <span className="pulse-dot"></span>

                                Personal and business finances in one place

                            </div>



                            <h1>

                                One clear view of

                                <span>your money.</span>

                            </h1>



                            <p className="hero-description">

                                Track income, expenses and bank-linked or manual accounts

                                in a single dashboard. See what changed and make your next

                                financial decision with the full picture in front of you.

                            </p>



                            <p className="hero-description-mobile">
                                Track income, expenses, and accounts in one clear dashboard.
                            </p>



                            <div className="hero-buttons">

                                <Link to="/plans?plan=free" className="primary-button">

                                    <span className="hero-cta-desktop-label">Start Tracking Free</span>
                                    <span className="hero-cta-mobile-label">Sign Up</span>

                                    <span>→</span>

                                </Link>



                                <a href="#how-it-works" className="secondary-button">

                                    <span className="hero-cta-desktop-label">See how it works</span>
                                    <span className="hero-cta-mobile-label">How it works</span>

                                </a>

                            </div>



                            <div className="hero-trust">
                                <div>
                                    <strong>Manual or bank-linked accounts</strong>
                                    <small>Personal and business records in one clear dashboard.</small>
                                </div>

                            </div>

                        </div>



                        {/* MOBILE DASHBOARD MOCKUP */}

                        <div className="hero-dashboard-wrapper">

                            <div className="dashboard-glow"></div>



                            <div className="hero-phone">

                                <div className="phone-frame">

                                    <div className="phone-speaker"></div>



                                    <div className="phone-screen">

                                        <div className="mobile-app-header">

                                            <div>

                                                <small>Good morning, Jester</small>

                                                <strong>Financial Overview</strong>

                                                <span className="mobile-feed-status">

                                                    <i aria-hidden="true"></i>

                                                    Preview ledger · 09:41 WAT

                                                </span>

                                            </div>



                                            <div className="mobile-profile">J</div>

                                        </div>



                                        <div className="mobile-balance-card">

                                            <div className="mobile-balance-top">

                                                <span>Total Balance</span>

                                                <span className="mobile-balance-menu">•••</span>

                                            </div>



                                            <strong>₦167,420.50</strong>



                                            <div className="mobile-balance-change">

                                                ↑ ₦7,680.50 vs. prior period

                                            </div>

                                        </div>



                                        <div className="mobile-summary">

                                            <div className="mobile-stat">

                                                <span>Income</span>

                                                <strong className="income-text">₦286,740.50</strong>

                                                <small>This month</small>

                                            </div>



                                            <div className="mobile-stat">

                                                <span>Expenses</span>

                                                <strong className="expense-text">₦119,320.00</strong>

                                                <small>This month</small>

                                            </div>

                                        </div>



                                        <div className="mobile-chart-card">

                                            <div className="mobile-card-header">

                                                <div>

                                                    <small>Spending overview</small>

                                                    <strong>₦119,320.00</strong>

                                                </div>



                                                <span>This month</span>

                                            </div>



                                            <div className="mobile-chart">

                                                <div className="mobile-chart-grid">

                                                    <span></span>

                                                    <span></span>

                                                    <span></span>

                                                    <span></span>

                                                </div>



                                                <div className="mobile-chart-line">

                                                    <span></span>

                                                    <span></span>

                                                    <span></span>

                                                    <span></span>

                                                    <span></span>

                                                    <span></span>

                                                    <span></span>

                                                </div>



                                                <div className="mobile-chart-labels">

                                                    <span>01</span>

                                                    <span>05</span>

                                                    <span>10</span>

                                                    <span>15</span>

                                                    <span>20</span>

                                                    <span>25</span>

                                                    <span>30</span>

                                                </div>

                                            </div>

                                        </div>



                                        <div className="mobile-transactions">

                                            <div className="mobile-transactions-header">

                                                <div>

                                                    <small>Recent transactions</small>

                                                    <strong>Activity</strong>

                                                </div>



                                                <span>View all</span>

                                            </div>



                                            <div className="mobile-transaction">

                                                <div className="mobile-transaction-icon income-icon">

                                                    S

                                                </div>



                                                <div className="mobile-transaction-info">

                                                    <strong>Salary</strong>

                                                    <small>Today · GTBank • 8812</small>

                                                </div>



                                                <b className="income-text">+₦201,990.50</b>

                                            </div>



                                            <div className="mobile-transaction">

                                                <div className="mobile-transaction-icon expense-icon">

                                                    F

                                                </div>



                                                <div className="mobile-transaction-info">

                                                    <strong>Food</strong>

                                                    <small>Yesterday · Access Bank • 4321</small>

                                                </div>



                                                <b className="expense-text">-₦32,480.00</b>

                                            </div>



                                            <div className="mobile-transaction">

                                                <div className="mobile-transaction-icon expense-icon">

                                                    T

                                                </div>



                                                <div className="mobile-transaction-info">

                                                    <strong>Transport</strong>

                                                    <small>Yesterday · Kuda Ledger</small>

                                                </div>



                                                <b className="expense-text">-₦4,260.50</b>

                                            </div>

                                        </div>



                                        <div className="mobile-bottom-nav">

                                            <div className="mobile-nav-item active">

                                                <span>⌂</span>

                                                <small>Home</small>

                                            </div>



                                            <div className="mobile-nav-item">

                                                <span>↕</span>

                                                <small>Activity</small>

                                            </div>



                                            <div className="mobile-add-button">

                                                +

                                            </div>



                                            <div className="mobile-nav-item">

                                                <span>◔</span>

                                                <small>Analytics</small>

                                            </div>



                                            <div className="mobile-nav-item">

                                                <span>◎</span>

                                                <small>Accounts</small>

                                            </div>

                                        </div>

                                    </div>

                                </div>

                            </div>

                        </div>

                    </div>

                </section>





                {/* FEATURES */}

                <FeatureShowcase />





                {/* BUSINESS */}

                <section className="business-section audience-section" id="business">
                    <div className="audience-switcher" role="tablist" aria-label="Choose an audience">
                        <button type="button" role="tab" aria-selected={!businessAudience} className={!businessAudience ? "active" : ""} onClick={() => setBusinessAudience(false)}>● <span>For Individuals</span></button>
                        <button type="button" role="tab" aria-selected={businessAudience} className={businessAudience ? "active" : ""} onClick={() => setBusinessAudience(true)}>▦ <span>For Businesses</span></button>
                    </div>
                    <div className="landing-container audience-grid">
                        <div className="audience-content">
                            <span className="section-label">{businessAudience ? "BUSINESS FINANCE" : "PERSONAL FINANCE"}</span>
                            <h2>{businessAudience ? <>Manage your <span>business finances</span> with confidence.</> : <>Take control of your personal <span>finances</span>.</>}</h2>
                            <p>{businessAudience ? "Track business income, expenses, and cash flow in one clear place so you can make informed financial decisions." : "Track your spending, monitor multiple accounts, and get smart insights to make better financial decisions."}</p>
                            <div className="audience-benefits">{(businessAudience ? ["Track business income and expenses.", "Monitor business cash flow.", "Understand your business spending.", "Make informed financial decisions."] : ["Track income and expenses.", "Manage multiple accounts.", "Understand your spending habits.", "Get AI-powered insights."]).map((benefit) => <div key={benefit}><span>✓</span>{benefit}</div>)}</div>
                            <Link className="audience-cta" to="/plans?plan=free">Start for Free <span>→</span></Link>
                        </div>
                        <div className={`audience-dashboard ${businessAudience ? "is-business" : ""}`} aria-label="FinTrack dashboard preview"><aside><strong><b>▥</b> FinTrack</strong>{["⌂ Dashboard", "▤ Transactions", "▥ Analytics", "▣ Accounts", "✥ AI Insights", "⚙ Settings"].map((item, i) => <div className={`preview-nav ${i === 0 ? "active" : ""}`} key={item}>{item}</div>)}</aside><div className="preview-main"><div className="preview-welcome"><div><h3>Welcome back, Samuel 👋</h3><small>Here's your financial overview for this month.</small></div><b>SO</b></div><div className="preview-stats"><div><span>↗</span><small>{businessAudience ? "Total Revenue" : "Total Income"}</small><strong>₦850,000</strong><em>↑ 12%</em></div><div><span>↓</span><small>Total Expenses</small><strong>₦420,000</strong><em>↑ 8%</em></div><div><span>▰</span><small>{businessAudience ? "Cash Flow" : "Balance"}</small><strong>₦430,000</strong></div></div><div className="preview-chart"><strong>{businessAudience ? "Cash Flow Overview" : "Spending Overview"}</strong><div className="chart-line">{[1,2,3,4,5,6,7].map((n) => <i key={n}></i>)}</div><div className="chart-days">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((day) => <span key={day}>{day}</span>)}</div></div></div></div>
                    </div>
                </section>

                <section className="business-section legacy-business-section" id="business-legacy">

                    <div className="landing-container business-grid">

                        <div className="business-content">

                            <span className="section-label">

                                FOR BUSINESSES

                            </span>



                            <h2>

                                Your business needs more

                                <br />

                                than a bank balance.

                            </h2>



                            <p>

                                Running a business means money is constantly coming

                                in and going out. FinTrack is designed to help

                                business owners understand that movement from one

                                place.

                            </p>



                            <div className="business-points">

                                <div>



                                    <div>

                                        <strong>Monitor cash flow</strong>

                                        <p>

                                            Understand what is coming in and what is

                                            leaving your business.

                                        </p>

                                    </div>

                                </div>



                                <div>



                                    <div>

                                        <strong>Track business expenses</strong>

                                        <p>

                                            Keep operating costs organized and visible.

                                        </p>

                                    </div>

                                </div>



                                <div>



                                    <div>

                                        <strong>Understand performance</strong>

                                        <p>

                                            Turn financial activity into information that

                                            supports better decisions.

                                        </p>

                                    </div>

                                </div>

                            </div>

                        </div>



                        <div className="business-dashboard">

                            <div className="business-card-header">

                                <div>

                                    <small>Business overview</small>

                                    <strong>This month</strong>

                                </div>



                                <span>•••</span>

                            </div>



                            <div className="business-stat-main">

                                <span>Net cash flow</span>

                                <strong>+₦424,356.25</strong>

                                <small>Revenue less recorded expenses</small>

                            </div>



                            <div className="business-stat-grid">

                                <div>

                                    <span>Revenue</span>

                                    <strong>₦846,275.00</strong>

                                </div>



                                <div>

                                    <span>Expenses</span>

                                    <strong>₦421,918.75</strong>

                                </div>

                            </div>



                            <div className="business-bars">

                                <span style={{ height: "42%" }}></span>

                                <span style={{ height: "67%" }}></span>

                                <span style={{ height: "49%" }}></span>

                                <span style={{ height: "79%" }}></span>

                                <span style={{ height: "58%" }}></span>

                                <span style={{ height: "91%" }}></span>

                                <span style={{ height: "72%" }}></span>

                            </div>

                        </div>

                    </div>

                </section>



                {/* BANKS */}

                <section className="bank-section" id="banks">

                    <div className="landing-container bank-grid">

                        <div className="bank-visual">

                            <div className="bank-card">

                                <div className="bank-card-header">

                                    <span>Connected accounts</span>

                                    <span className="connected-status">

                                        ● Preview data · NGN

                                    </span>

                                </div>



                                <div className="bank-total">

                                    <small>Total across accounts</small>

                                    <strong>₦1,284,500.00</strong>

                                </div>



                                <div className="bank-account">

                                    <div className="bank-logo">GT</div>



                                    <div>

                                        <strong>GTBank</strong>

                                        <small>•••• 8812</small>

                                    </div>



                                    <b>₦624,385.75</b>

                                </div>



                                <div className="bank-account">

                                    <div className="bank-logo">AB</div>



                                    <div>

                                        <strong>Access Bank</strong>

                                        <small>•••• 4321</small>

                                    </div>



                                    <b>₦410,214.20</b>

                                </div>



                                <div className="bank-account">

                                    <div className="bank-logo">K</div>



                                    <div>

                                        <strong>Kuda Ledger</strong>

                                        <small>NGN · mobile wallet</small>

                                    </div>



                                    <b>₦249,900.05</b>

                                </div>



                                <button className="connect-bank-button">

                                    + Connect another account

                                </button>

                            </div>

                        </div>



                        <div className="bank-content">

                            <span className="section-label">

                                CONNECT YOUR FINANCES

                            </span>



                            <h2>

                                Multiple accounts.

                                <br />

                                <span>One financial picture.</span>

                            </h2>



                            <p>

                                Instead of checking different banking apps to

                                understand your money, FinTrack is designed to bring

                                supported accounts together into one financial view.

                            </p>



                            <div className="bank-features">

                                <div>

                                    <span className="check">✓</span>



                                    <div>

                                        <strong>Multiple accounts</strong>

                                        <small>

                                            Keep your connected financial accounts in one

                                            place.

                                        </small>

                                    </div>

                                </div>



                                <div>

                                    <span className="check">✓</span>



                                    <div>

                                        <strong>Automatic tracking</strong>

                                        <small>

                                            Reduce the need to manually record every

                                            transaction.

                                        </small>

                                    </div>

                                </div>



                                <div>

                                    <span className="check">✓</span>



                                    <div>

                                        <strong>Combined financial view</strong>

                                        <small>

                                            Understand your overall financial position

                                            faster.

                                        </small>

                                    </div>

                                </div>

                            </div>



                            <Link to="/plans?plan=free" className="primary-button">

                                Create your account

                                <span>→</span>

                            </Link>

                        </div>

                    </div>

                </section>



                {/* TRUST */}

                <section className="trust-section" aria-labelledby="trust-title">

                    <div className="landing-container">

                        <div className="trust-heading">

                            <span className="section-label">CONTROL AND CLARITY</span>

                            <h2 id="trust-title">Financial visibility without giving up control.</h2>

                        </div>



                        <div className="trust-grid">

                            <article className="trust-card">

                                <span className="trust-index">01</span>

                                <h3>You decide what to connect</h3>

                                <p>Record finances manually or add supported accounts. Bank linking is optional and never required to use the core ledger.</p>

                            </article>



                            <article className="trust-card">

                                <span className="trust-index">02</span>

                                <h3>See where the numbers come from</h3>

                                <p>Balances and charts are grounded in your recorded activity, with sample figures clearly identified across the product previews.</p>

                            </article>



                            <article className="trust-card">

                                <span className="trust-index">03</span>

                                <h3>Clear features, clear limits</h3>

                                <p>FinTrack labels previews and developing capabilities directly, so you know what is available today and what is still in progress.</p>

                            </article>

                        </div>

                    </div>

                </section>



                {/* PRICING PREVIEW */}

                <section className="pricing-section pricing-preview-section" id="pricing" aria-labelledby="pricing-preview-title">

                    <div className="landing-container">

                        <div className="section-heading centered pricing-heading">

                            <span className="section-label">SIMPLE, TRANSPARENT PRICING</span>

                            <h2 id="pricing-preview-title">Choose the plan that works for you.</h2>

                            <p>Start free, unlock deeper financial insights with Plus, or get the full power of FinTrack Pro.</p>

                        </div>

                        <div className="pricing-grid pricing-preview-grid">

                            {subscriptionPlans.map(plan => (

                                <article className={`pricing-card pricing-preview-card${plan.id === "plus" ? " pricing-card-popular" : ""}`} key={plan.id}>

                                    {plan.id === "plus" && <span className="pricing-popular-label">Popular</span>}

                                    <div className="pricing-card-heading"><h3>{plan.name}</h3></div>

                                    <div className="pricing-price"><strong>{"\u20A6"}{plan.prices.monthly}</strong><span>/month</span></div>

                                    <ul className="pricing-features">

                                        {plan.previewFeatures.map(feature => <li key={feature}>{feature}</li>)}

                                    </ul>

                                    <Link to={`/plans?plan=${plan.id}`} className={`pricing-button ${plan.id === "plus" ? "primary-button" : "secondary-button"}`}>

                                        {plan.id === "free" ? "Get Started Free" : `Explore ${plan.name}`}

                                    </Link>

                                </article>

                            ))}

                        </div>

                        <PaymentTrustMessage />

                        <div className="pricing-preview-footer">

                            <Link to="/plans" className="secondary-button">Compare All Plans</Link>

                            <p>Plan limits describe intended features. Some syncing and AI capabilities are still in development.</p>

                        </div>

                    </div>

                </section>



                {/* HOW IT WORKS */}

                <section className="steps-section" id="how-it-works" aria-labelledby="how-works-title">
                    <div className="landing-container">
                        <div className="section-heading centered how-works-heading">
                            <span className="section-label">HOW FINTRACK WORKS</span>
                            <h2 id="how-works-title">
                                Your money, organised
                                <br />
                                in <span>three simple steps.</span>
                            </h2>
                            <p>Bring your financial activity together, see the full picture and make more informed decisions.</p>
                        </div>

                        <div className="how-works-grid">
                            <article className="how-step">
                                <div className="how-step-top">
                                    <span className="how-step-number">01</span>
                                    <span className="how-step-kicker">GET STARTED</span>
                                </div>
                                <h3>Bring your finances together.</h3>
                                <p>Add the accounts you use and record income or expenses as they happen. Bank linking is optional.</p>

                                <div className="how-preview how-accounts-preview" aria-label="Illustration of account setup">
                                    <div className="how-preview-heading">
                                        <div>
                                            <small>YOUR FINANCES</small>
                                            <strong>Accounts</strong>
                                        </div>
                                        <span className="how-preview-menu">•••</span>
                                    </div>
                                    <div className="how-account-row">
                                        <span className="how-account-icon bank-icon">B</span>
                                        <span><strong>Bank account</strong><small>Added account</small></span>
                                        <b>•••• 4821</b>
                                    </div>
                                    <div className="how-account-row">
                                        <span className="how-account-icon cash-icon">₦</span>
                                        <span><strong>Cash records</strong><small>Manual entries</small></span>
                                        <b>Available</b>
                                    </div>
                                    <div className="how-preview-action">
                                        <span>+</span> Add an account or record
                                    </div>
                                    <small className="how-sample-note">Illustrative interface</small>
                                </div>
                            </article>

                            <article className="how-step how-step-featured">
                                <div className="how-step-top">
                                    <span className="how-step-number">02</span>
                                    <span className="how-step-kicker">STAY ORGANISED</span>
                                </div>
                                <h3>See everything in one place.</h3>
                                <p>Keep income, expenses and transactions organised by date, account and category.</p>

                                <div className="how-preview how-dashboard-preview" aria-label="Illustration of the FinTrack financial overview">
                                    <div className="how-preview-heading">
                                        <div>
                                            <small>FINANCIAL OVERVIEW</small>
                                            <strong>Your dashboard</strong>
                                        </div>
                                        <span className="how-period">This month⌄</span>
                                    </div>
                                    <div className="how-balance-panel">
                                        <small>Total recorded balance</small>
                                        <strong>₦167,420.50</strong>
                                        <div className="how-balance-meta"><span>Income</span><b>₦286,740.50</b><i></i><span>Expenses</span><b>₦119,320.00</b></div>
                                    </div>
                                    <div className="how-chart-panel">
                                        <div className="how-chart-heading"><span>Spending overview</span><strong>₦119,320.00</strong></div>
                                        <div className="how-chart-bars" aria-hidden="true">
                                            <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
                                        </div>
                                        <div className="how-chart-labels"><span>01</span><span>07</span><span>14</span><span>21</span><span>30</span></div>
                                    </div>
                                    <small className="how-sample-note">Sample figures for illustration</small>
                                </div>
                            </article>

                            <article className="how-step">
                                <div className="how-step-top">
                                    <span className="how-step-number">03</span>
                                    <span className="how-step-kicker">GET PERSPECTIVE</span>
                                </div>
                                <h3>Understand where it goes.</h3>
                                <p>Review spending by category and spot patterns that can help you plan what comes next.</p>

                                <div className="how-preview how-insights-preview" aria-label="Illustration of spending by category">
                                    <div className="how-preview-heading">
                                        <div>
                                            <small>SPENDING BREAKDOWN</small>
                                            <strong>Where your money goes</strong>
                                        </div>
                                        <span className="how-preview-menu">•••</span>
                                    </div>
                                    <div className="how-insight-total">
                                        <small>Recorded expenses</small>
                                        <strong>₦119,320.00</strong>
                                        <span>This month</span>
                                    </div>
                                    <div className="how-category">
                                        <div><span>Bills</span><b>₦43,665</b></div>
                                        <span className="how-category-track"><i style={{ width: "37%" }}></i></span>
                                    </div>
                                    <div className="how-category">
                                        <div><span>Food</span><b>₦32,480</b></div>
                                        <span className="how-category-track"><i style={{ width: "27%" }}></i></span>
                                    </div>
                                    <div className="how-category">
                                        <div><span>Shopping</span><b>₦24,915</b></div>
                                        <span className="how-category-track"><i style={{ width: "21%" }}></i></span>
                                    </div>
                                    <div className="how-category">
                                        <div><span>Transport</span><b>₦18,260</b></div>
                                        <span className="how-category-track"><i style={{ width: "15%" }}></i></span>
                                    </div>
                                    <small className="how-sample-note">Sample figures for illustration</small>
                                </div>
                            </article>
                        </div>

                        <div className="how-works-footer">
                            <p>A clearer picture of your money starts with a few simple steps.</p>
                            <Link to="/plans?plan=free" className="primary-button">
                                Get Started Free <span>→</span>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* AI */}

                <section className="ai-section">

                    <div className="landing-container ai-box">

                        <div className="ai-content">

                            <div className="ai-badge">

                                <span aria-hidden="true">01</span>

                                FINTRACK INTELLIGENCE

                            </div>



                            <h2>

                                Don't just collect

                                <br />

                                numbers. <span>Understand them.</span>

                            </h2>



                            <p>

                                FinTrack is designed to eventually turn your

                                financial data into useful answers — helping you

                                identify spending patterns, understand changes and

                                interact with your finances naturally.

                            </p>



                            <div className="ai-points">

                                <div>

                                    <span>01</span>

                                    Spending pattern analysis

                                </div>



                                <div>

                                    <span>02</span>

                                    Financial insights

                                </div>



                                <div>

                                    <span>03</span>

                                    Natural-language interaction

                                </div>

                            </div>

                        </div>



                        <div className="ai-terminal">

                            <div className="terminal-header">

                                <span></span>

                                <span></span>

                                <span></span>

                            </div>



                            <div className="terminal-content">

                                <small>FINTRACK / INSIGHTS</small>



                                <p className="terminal-question">

                                    "Where did most of my money go this month?"

                                </p>



                                <div className="terminal-answer">

                                    <span aria-hidden="true">01</span>



                                    <p>

                                        Your largest spending category this month was

                                        <strong> Food & Dining</strong> at ₦32,480.00

                                        of ₦119,320.00 in recorded outflows (27.2%).

                                    </p>

                                </div>



                                <div className="terminal-stat">

                                    <span>Monthly spending</span>

                                    <strong>₦119,320.00</strong>

                                </div>

                            </div>

                        </div>

                    </div>

                </section>



                {/* CTA */}

                <section className="cta-section">

                    <div className="cta-orb"></div>



                    <div className="landing-container cta-content">

                        <span className="section-label">

                            YOUR MONEY. YOUR CONTROL.

                        </span>



                        <h2>

                            See your finances

                            <br />

                            with <span>clarity.</span>

                        </h2>



                        <p>

                            Start building a clearer picture of your money with
    
                            FinTrack.

                        </p>



                        <div className="cta-buttons">

                            <Link to="/plans?plan=free" className="primary-button large">

                                Get Started Free

                                <span>→</span>

                            </Link>



                            <Link to="/auth?mode=login" className="secondary-button">

                                Already have an account?

                            </Link>

                        </div>

                    </div>

                </section>

            </main>



            {/* FOOTER */}

            <footer className="landing-footer">

                <div className="landing-container footer-grid">

                    <div className="footer-brand">

                        <a href="#" className="brand">

                            <img src="/fintrack-logo-pack/png/logo-horizontal-dark-1200.png" alt="" />

                        </a>



                        <p>

                            A clearer way to understand, track and manage your

                            money.

                        </p>

                    </div>



                    <div className="footer-column">

                        <strong>Product</strong>

                        <a href="#features">Features</a>

                        <a href="#business">For Business</a>

                        <a href="#banks">Bank Linking</a>

                        <a href="#how-it-works">How It Works</a>

                        <Link to="/plans">Pricing</Link>

                    </div>



                    <div className="footer-column">

                        <strong>Account</strong>

                        <Link to="/auth?mode=login">Log in</Link>

                        <Link to="/plans?plan=free">Create account</Link>

                    </div>



                    <div className="footer-column">

                        <strong>FinTrack</strong>
                        <span>Personal finance</span>
                        <span>Business finance</span>
                        <span>Financial visibility</span>

                    </div>

                </div>



                <div className="landing-container footer-bottom">

                    <span>© 2026 FinTrack. All rights reserved.</span>

                    <span>Built for better financial clarity.</span>

                </div>

            </footer>

        </div >

    );

};



export default LandingPage;
