import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAppSelector } from "../store/hooks";
import { homePathFor } from "../lib/roles";
import { hasDemo, hideDemoChat, openDemoChat } from "../lib/demoWidget";

/**
 * Public marketing page at "/".
 * Logged-out visitors see the product; logged-in users go straight to their dashboard.
 */
export default function LandingPage() {
    const status = useAppSelector((state) => state.auth.status);
    const role = useAppSelector((state) => state.auth.user?.role);

    // the demo chat bubble lives on <body>, outside React: hide it when we leave this page
    useEffect(() => hideDemoChat, []);

    if (status === "authenticated") {
        return <Navigate to={homePathFor(role)} replace />;
    }

    return (
        <div className="min-h-screen overflow-x-hidden bg-white text-gray-900">
            <NavBar />
            <Hero />
            <Marquee />
            <HowItWorks />
            <Features />
            <EmbedSection />
            <Faq />
            <FinalCta />
            <Footer />
        </div>
    );
}

/* ───────────────────────── Helpers ───────────────────────── */

const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Fades + slides its children in the first time they scroll into view.
 * IntersectionObserver tells us when an element becomes visible, without
 * listening to every scroll event.
 */
function Reveal({
    children,
    delay = 0,
    className = "",
}: {
    children: React.ReactNode;
    delay?: number;
    className?: string;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const node = ref.current;
        if (!node) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisible(true);
                    observer.disconnect(); // animate once, then stop watching
                }
            },
            { threshold: 0.15 }
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    return (
        <div
            ref={ref}
            className={`reveal ${visible ? "is-visible" : ""} ${className}`}
            style={{ transitionDelay: `${delay}ms` }}
        >
            {children}
        </div>
    );
}

/* ───────────────────────── Nav ───────────────────────── */

function Logo() {
    return (
        <Link to="/" className="group flex items-center gap-2 font-bold text-gray-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30 transition-transform group-hover:rotate-6 group-hover:scale-110">
                <ChatIcon className="h-4 w-4" />
            </span>
            SupportDesk AI
        </Link>
    );
}

function NavBar() {
    // add a shadow once the page is scrolled
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <header
            className={`sticky top-0 z-40 transition-all duration-300 ${
                scrolled
                    ? "border-b border-gray-200/70 bg-white/80 shadow-sm backdrop-blur-md"
                    : "border-b border-transparent bg-transparent"
            }`}
        >
            <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
                <Logo />

                <div className="hidden items-center gap-8 text-sm font-medium text-gray-600 md:flex">
                    {[
                        ["#how-it-works", "How it works"],
                        ["#features", "Features"],
                        ["#faq", "FAQ"],
                    ].map(([href, label]) => (
                        <a key={href} href={href} className="group relative py-1 hover:text-gray-900">
                            {label}
                            {/* underline that grows on hover */}
                            <span className="absolute inset-x-0 -bottom-0.5 h-0.5 origin-left scale-x-0 rounded bg-blue-600 transition-transform duration-300 group-hover:scale-x-100" />
                        </a>
                    ))}
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        to="/login"
                        className="rounded-md px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
                    >
                        Log in
                    </Link>
                    <Link
                        to="/register"
                        className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-lg"
                    >
                        Get started
                    </Link>
                </div>
            </nav>
        </header>
    );
}

/* ───────────────────────── Hero ───────────────────────── */

/**
 * "Try the live demo": opens the REAL widget (our widget.js) for a demo store,
 * so visitors can ask questions without signing up.
 */
function DemoButton() {
    const [state, setState] = useState<"idle" | "loading" | "slow" | "error">("idle");

    const handleClick = () => {
        setState("loading");
        // a sleeping free server can take a while: change the text after 4 s
        const slowTimer = window.setTimeout(() => setState((s) => (s === "loading" ? "slow" : s)), 4000);
        openDemoChat()
            .then(() => setState("idle"))
            .catch(() => setState("error"))
            .finally(() => window.clearTimeout(slowTimer));
    };

    const busy = state === "loading" || state === "slow";

    return (
        <div className="flex flex-col items-center sm:items-start">
            <button
                type="button"
                onClick={handleClick}
                disabled={busy}
                className="group inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-gray-300 bg-white/80 px-6 py-3.5 font-semibold text-gray-800 backdrop-blur transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:bg-white hover:text-blue-700 hover:shadow-md disabled:cursor-wait disabled:opacity-80 sm:w-auto"
            >
                {busy ? (
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                        <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                ) : (
                    // pulsing green "live" dot
                    <span className="relative flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
                    </span>
                )}
                {state === "slow" ? "Waking up the server…" : busy ? "Starting demo…" : "Try the live demo"}
            </button>
            <p className="mt-2 text-xs text-gray-500" aria-live="polite">
                {state === "error"
                    ? "The demo couldn't start. Please try again in a moment."
                    : "No sign-up. Ask about a sample shoe store's shipping and returns."}
            </p>
        </div>
    );
}

function Hero() {
    return (
        <section className="relative -mt-14 overflow-hidden pt-14">
            {/* soft moving colour blobs in the background */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
                <div className="absolute inset-0 bg-gradient-to-b from-blue-50/80 via-white to-white" />
                <div className="absolute -left-24 -top-24 h-96 w-96 animate-blob rounded-full bg-blue-400/40 blur-3xl" />
                <div className="absolute -right-20 top-20 h-96 w-96 animate-blob rounded-full bg-indigo-400/35 blur-3xl [animation-delay:-5s]" />
                <div className="absolute bottom-0 left-1/3 h-80 w-80 animate-blob rounded-full bg-sky-300/40 blur-3xl [animation-delay:-9s]" />
                {/* faint dot grid */}
                <div className="absolute inset-0 bg-[radial-gradient(#c7d2fe_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)] opacity-60" />
            </div>

            <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-2">
                <div>
                    <span className="inline-flex animate-fade-up items-center gap-2 rounded-full border border-blue-200 bg-white/70 px-3 py-1 text-xs font-semibold text-blue-700 shadow-sm backdrop-blur">
                        <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500 opacity-75" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
                        </span>
                        AI support, trained on your own documents
                    </span>

                    <h1 className="mt-6 animate-fade-up text-4xl font-extrabold leading-[1.1] tracking-tight [animation-delay:100ms] sm:text-5xl xl:text-6xl">
                        Answer customer questions{" "}
                        <span className="animate-gradient bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-500 bg-[length:200%_auto] bg-clip-text text-transparent">
                            instantly
                        </span>
                        , from your own docs
                    </h1>

                    <p className="mt-6 max-w-xl animate-fade-up text-lg leading-relaxed text-gray-600 [animation-delay:200ms]">
                        Upload your FAQs, policies and manuals as PDFs. Add one line of code to your
                        website. Your customers get accurate answers 24/7, and you see every
                        question the bot couldn&apos;t answer.
                    </p>

                    <div className="mt-8 flex animate-fade-up flex-col gap-3 [animation-delay:300ms] sm:flex-row sm:items-start">
                        <Link
                            to="/register"
                            className="group relative overflow-hidden rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3.5 text-center font-semibold text-white shadow-lg shadow-blue-600/30 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-600/40"
                        >
                            {/* light sweep on hover */}
                            <span className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-white/25 transition-all duration-700 group-hover:left-full" />
                            <span className="relative inline-flex items-center gap-2">
                                Create your free account
                                <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                            </span>
                        </Link>
                        {hasDemo ? (
                            <DemoButton />
                        ) : (
                            <a
                                href="#how-it-works"
                                className="rounded-xl border border-gray-300 bg-white/80 px-6 py-3.5 text-center font-semibold text-gray-700 backdrop-blur transition-all hover:-translate-y-0.5 hover:border-gray-400 hover:bg-white"
                            >
                                See how it works
                            </a>
                        )}
                    </div>

                    <ul className="mt-8 grid animate-fade-up gap-2.5 text-sm text-gray-600 [animation-delay:400ms] sm:grid-cols-2">
                        {[
                            "Answers only from your content",
                            "Says “I don’t know” instead of guessing",
                            "Live in minutes, no coding",
                            "Your data stays private to your company",
                        ].map((item) => (
                            <li key={item} className="flex items-center gap-2">
                                <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-green-100">
                                    <CheckIcon className="h-3 w-3 text-green-600" />
                                </span>
                                {item}
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="animate-fade-up [animation-delay:250ms]">
                    <AnimatedChat />
                </div>
            </div>
        </section>
    );
}

/* ───────────────────────── Animated chat demo ───────────────────────── */

type DemoMessage = { from: "bot" | "user"; text: string };

const DEMO: DemoMessage[] = [
    { from: "bot", text: "Hi! How can I help you today?" },
    { from: "user", text: "Can I return shoes I bought on sale?" },
    {
        from: "bot",
        text: "Yes. Sale items can be returned within 14 days if they're unworn and in the original box. Refunds go back to your original payment method.",
    },
    { from: "user", text: "Do you ship to Canada?" },
    {
        from: "bot",
        text: "Sorry, I don't have information about that. Please contact our support team for help.",
    },
];

/**
 * Plays the demo conversation like a real chat: the customer's message appears,
 * the bot "types", then answers. Loops forever.
 * Each step is one timer; changing `shown` schedules the next one.
 */
function AnimatedChat() {
    const [reduced] = useState(prefersReducedMotion);
    const [shown, setShown] = useState(reduced ? DEMO.length : 1); // how many messages are visible
    const [typing, setTyping] = useState(false);

    useEffect(() => {
        if (reduced) return; // show the whole chat, no animation

        const timers: number[] = [];
        const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

        if (shown >= DEMO.length) {
            // finished: pause, then restart
            later(() => setShown(1), 4500);
        } else if (DEMO[shown].from === "user") {
            later(() => setShown((n) => n + 1), 1300);
        } else {
            later(() => setTyping(true), 500);
            later(() => {
                setTyping(false);
                setShown((n) => n + 1);
            }, 2000);
        }

        return () => timers.forEach(clearTimeout); // stop timers if the page is left
    }, [shown, reduced]);

    return (
        <div className="relative mx-auto w-full max-w-sm lg:ml-auto">
            {/* glow behind the window */}
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-tr from-blue-400/40 via-indigo-400/30 to-sky-300/40 blur-2xl" />

            <div className="relative">
            <div className="overflow-hidden rounded-2xl border border-white/60 bg-white shadow-2xl shadow-blue-900/20 ring-1 ring-gray-900/5">
                <div className="flex items-center gap-3 bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-white">
                    <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/25">
                        <ChatIcon className="h-4 w-4" />
                        <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-indigo-600 bg-green-400" />
                    </span>
                    <div>
                        <p className="text-sm font-semibold leading-tight">Acme Shoes support</p>
                        <p className="text-xs opacity-85">Typically replies instantly</p>
                    </div>
                </div>

                <div className="flex h-[360px] flex-col justify-end gap-3 overflow-hidden bg-gray-50 p-4 text-sm">
                    {DEMO.slice(0, shown).map((m, i) => (
                        <Bubble key={i} from={m.from}>
                            {m.text}
                        </Bubble>
                    ))}
                    {typing && <TypingDots />}
                </div>

                <div className="flex items-center gap-2 border-t border-gray-200 bg-white p-3">
                    <div className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm text-gray-400">
                        Type your question…
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white">
                        <SendIcon className="h-4 w-4" />
                    </span>
                </div>
            </div>

            {/* the floating chat launcher, like on a real website */}
            <div className="absolute -bottom-[4.5rem] right-0 hidden animate-float sm:block">
                <span className="absolute inset-0 animate-ping rounded-full bg-blue-500/40" />
                <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xl shadow-blue-600/40">
                    <ChatIcon className="h-6 w-6" />
                </span>
            </div>
            </div>

            <p className="mt-6 text-center text-xs text-gray-500 sm:pr-20 sm:text-left">
                Example chat. The second question isn&apos;t in Acme&apos;s documents, so the bot
                says so instead of guessing.
            </p>
        </div>
    );
}

function Bubble({ from, children }: { from: "bot" | "user"; children: React.ReactNode }) {
    return from === "user" ? (
        <div className="ml-auto w-fit max-w-[80%] animate-pop-in rounded-2xl rounded-br-sm bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-2 text-white shadow-sm">
            {children}
        </div>
    ) : (
        <div className="w-fit max-w-[85%] animate-pop-in rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-3 py-2 text-gray-800 shadow-sm">
            {children}
        </div>
    );
}

function TypingDots() {
    return (
        <div className="flex w-fit animate-pop-in items-center gap-1 rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-3 py-3 shadow-sm">
            {[0, 150, 300].map((d) => (
                <span
                    key={d}
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400"
                    style={{ animationDelay: `${d}ms` }}
                />
            ))}
        </div>
    );
}

/* ───────────────────────── Marquee ───────────────────────── */

const PLATFORMS = ["HTML", "WordPress", "Shopify", "Webflow", "React", "Next.js", "Wix", "Squarespace", "Vue", "Angular"];

function Marquee() {
    return (
        <section className="border-y border-gray-100 bg-white py-8">
            <p className="text-center text-xs font-semibold uppercase tracking-widest text-gray-400">
                Works on any website where you can add a script
            </p>
            {/* the list is rendered twice and slides by 50%, so the loop is seamless */}
            <div className="relative mt-5 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
                <div className="flex w-max animate-marquee gap-12 hover:[animation-play-state:paused]">
                    {[...PLATFORMS, ...PLATFORMS].map((p, i) => (
                        <span
                            key={i}
                            aria-hidden={i >= PLATFORMS.length}
                            className="whitespace-nowrap text-lg font-semibold text-gray-300 transition-colors hover:text-gray-500"
                        >
                            {p}
                        </span>
                    ))}
                </div>
            </div>
        </section>
    );
}

/* ───────────────────────── How it works ───────────────────────── */

const STEPS = [
    {
        title: "Upload your documents",
        text: "Add PDFs: FAQs, return policies, product manuals. We split them into passages and index them for search by meaning.",
        icon: DocIcon,
    },
    {
        title: "Create a chat widget",
        text: "Pick a name, a welcome message and your brand colour. Preview it live before you publish.",
        icon: PaletteIcon,
    },
    {
        title: "Paste one line on your site",
        text: "Copy the embed code into your website. The chat bubble appears and starts answering customers.",
        icon: CodeIcon,
    },
];

function HowItWorks() {
    return (
        <section id="how-it-works" className="scroll-mt-16 py-24">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <Reveal>
                    <SectionHeading
                        eyebrow="How it works"
                        title="Live on your website in three steps"
                        text="No training, no coding, no data science team."
                    />
                </Reveal>

                <ol className="relative mt-14 grid gap-6 md:grid-cols-3">
                    {/* dashed line connecting the steps (desktop) */}
                    <div
                        aria-hidden="true"
                        className="absolute left-[16%] right-[16%] top-11 hidden border-t-2 border-dashed border-blue-200 md:block"
                    />
                    {STEPS.map((step, i) => (
                        <li key={step.title}>
                            <Reveal delay={i * 150} className="h-full">
                                <div className="group relative h-full rounded-2xl border border-gray-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-900/5">
                                    <div className="flex items-center gap-3">
                                        <span className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                                            <step.icon className="h-5 w-5" />
                                        </span>
                                        <span className="text-sm font-bold text-blue-600">Step {i + 1}</span>
                                    </div>
                                    <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                                    <p className="mt-2 text-sm leading-relaxed text-gray-600">{step.text}</p>
                                </div>
                            </Reveal>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

/* ───────────────────────── Features ───────────────────────── */

const FEATURES = [
    {
        title: "Grounded answers",
        text: "Answers come only from your documents. If the answer isn't there, the bot says so instead of making something up.",
        icon: ShieldIcon,
        color: "from-blue-500 to-indigo-500",
    },
    {
        title: "Unanswered questions report",
        text: "See which questions customers ask that your documents don't cover, ranked by how often they're asked.",
        icon: ChartIcon,
        color: "from-amber-500 to-orange-500",
    },
    {
        title: "Full conversation history",
        text: "Read every chat your customers had with the bot, and spot unanswered questions at a glance.",
        icon: ChatIcon,
        color: "from-sky-500 to-cyan-500",
    },
    {
        title: "Your brand, your widget",
        text: "Set the colour, name and welcome message. Create several widgets, and switch any of them off instantly.",
        icon: PaletteIcon,
        color: "from-pink-500 to-rose-500",
    },
    {
        title: "Team roles",
        text: "Admins manage documents and widgets. Agents read conversations. Everyone gets their own login.",
        icon: UsersIcon,
        color: "from-violet-500 to-purple-500",
    },
    {
        title: "Private by design",
        text: "Each company's documents and chats are kept separate. Your content is only ever used to answer your customers.",
        icon: LockIcon,
        color: "from-emerald-500 to-green-500",
    },
];

function Features() {
    return (
        <section id="features" className="relative scroll-mt-16 bg-gray-50 py-24">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <Reveal>
                    <SectionHeading
                        eyebrow="Features"
                        title="Everything you need to automate support"
                        text="Built for small teams who answer the same questions every day."
                    />
                </Reveal>

                <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {FEATURES.map((f, i) => (
                        <Reveal key={f.title} delay={(i % 3) * 120} className="h-full">
                            <div className="group relative h-full overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-gray-900/5">
                                {/* coloured glow that appears on hover */}
                                <div
                                    className={`absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${f.color} opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-20`}
                                />
                                <span
                                    className={`relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${f.color} text-white shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3`}
                                >
                                    <f.icon className="h-5 w-5" />
                                </span>
                                <h3 className="relative mt-4 font-semibold">{f.title}</h3>
                                <p className="relative mt-2 text-sm leading-relaxed text-gray-600">{f.text}</p>
                            </div>
                        </Reveal>
                    ))}
                </div>
            </div>
        </section>
    );
}

/* ───────────────────────── Embed code ───────────────────────── */

function EmbedSection() {
    return (
        <section className="py-24">
            <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
                <Reveal>
                    <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">
                        Works with any website
                    </p>
                    <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                        One line of code. That&apos;s it.
                    </h2>
                    <p className="mt-4 text-gray-600">
                        If you can add a script tag, you can add the chat. The widget is isolated
                        from your site&apos;s styles, so it never breaks your design, and you can
                        update its colour or switch it off from your dashboard at any time.
                    </p>
                    <ul className="mt-6 space-y-2 text-sm text-gray-700">
                        {["Loads asynchronously, so it won't block your page", "Full-screen chat on phones", "Conversations continue after a page reload"].map((t) => (
                            <li key={t} className="flex items-center gap-2">
                                <CheckIcon className="h-4 w-4 text-green-600" /> {t}
                            </li>
                        ))}
                    </ul>
                </Reveal>

                <Reveal delay={150}>
                    <div className="group relative">
                        <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-500 opacity-40 blur-lg transition-opacity duration-500 group-hover:opacity-70" />
                        <div className="relative overflow-hidden rounded-2xl bg-gray-900 shadow-2xl">
                            {/* fake editor title bar */}
                            <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
                                <span className="h-3 w-3 rounded-full bg-red-400" />
                                <span className="h-3 w-3 rounded-full bg-yellow-400" />
                                <span className="h-3 w-3 rounded-full bg-green-400" />
                                <span className="ml-3 text-xs text-gray-400">index.html</span>
                            </div>
                            <pre className="overflow-x-auto p-5 text-sm leading-relaxed text-gray-100">
                                <code>
                                    <span className="text-gray-500">{"<!-- paste before </body> -->"}</span>
                                    {"\n"}
                                    <span className="text-pink-400">{"<script"}</span>
                                    {"\n  "}
                                    <span className="text-sky-300">src</span>=
                                    <span className="text-green-300">&quot;https://…/widget.js&quot;</span>
                                    {"\n  "}
                                    <span className="text-sky-300">data-widget-id</span>=
                                    <span className="text-green-300">&quot;wdg_your_widget_id&quot;</span>
                                    {"\n  "}
                                    <span className="text-sky-300">async</span>
                                    <span className="text-pink-400">{"></script>"}</span>
                                    <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-gray-300" />
                                </code>
                            </pre>
                        </div>
                    </div>
                </Reveal>
            </div>
        </section>
    );
}

/* ───────────────────────── FAQ ───────────────────────── */

const FAQS = [
    {
        q: "What kind of documents can I upload?",
        a: "Text-based PDFs up to 5 MB each, such as FAQs, policies and manuals. Scanned PDFs (images of pages) aren't supported yet.",
    },
    {
        q: "What happens when the bot doesn't know the answer?",
        a: "It replies that it doesn't have that information and suggests contacting your support team. The question is saved to your Unanswered report so you can add the missing information.",
    },
    {
        q: "Can other companies see my documents or chats?",
        a: "No. Every document, widget and conversation belongs to one company, and every search is restricted to that company's own content.",
    },
    {
        q: "Do my customers need an account to chat?",
        a: "No. They just open the chat bubble on your website. Their conversation continues if they reload the page.",
    },
    {
        q: "Can I turn the chat off?",
        a: "Yes. Switch a widget off in your dashboard and the chat bubble disappears from your site right away, with no code change.",
    },
];

function Faq() {
    return (
        <section id="faq" className="scroll-mt-16 bg-gray-50 py-24">
            <div className="mx-auto max-w-3xl px-4 sm:px-6">
                <Reveal>
                    <SectionHeading eyebrow="FAQ" title="Questions, answered" />
                </Reveal>

                <Reveal delay={100}>
                    <div className="mt-10 space-y-3">
                        {FAQS.map((item) => (
                            <details
                                key={item.q}
                                className="group rounded-2xl border border-gray-200 bg-white p-5 transition-shadow open:shadow-lg open:shadow-gray-900/5 hover:border-blue-200"
                            >
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                                    {item.q}
                                    <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-blue-50 text-lg text-blue-600 transition-transform duration-300 group-open:rotate-45">
                                        +
                                    </span>
                                </summary>
                                <p className="mt-3 animate-fade-up text-sm leading-relaxed text-gray-600 [animation-duration:0.4s]">
                                    {item.a}
                                </p>
                            </details>
                        ))}
                    </div>
                </Reveal>
            </div>
        </section>
    );
}

/* ───────────────────────── Final CTA + footer ───────────────────────── */

function FinalCta() {
    return (
        <section className="py-24">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
                <Reveal>
                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 bg-[length:200%_auto] px-6 py-16 text-center text-white shadow-2xl shadow-blue-900/30 animate-gradient sm:px-12">
                        <div aria-hidden="true" className="absolute -left-16 -top-16 h-56 w-56 animate-blob rounded-full bg-white/10 blur-2xl" />
                        <div aria-hidden="true" className="absolute -bottom-20 -right-10 h-64 w-64 animate-blob rounded-full bg-sky-300/20 blur-2xl [animation-delay:-6s]" />

                        <h2 className="relative text-3xl font-bold tracking-tight sm:text-4xl">
                            Stop answering the same questions
                        </h2>
                        <p className="relative mx-auto mt-4 max-w-xl text-blue-100">
                            Create your account, upload one PDF and put the chat on your site today.
                        </p>
                        <Link
                            to="/register"
                            className="group relative mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-semibold text-blue-700 shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl"
                        >
                            Get started for free
                            <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                        </Link>
                    </div>
                </Reveal>
            </div>
        </section>
    );
}

function Footer() {
    return (
        <footer className="border-t border-gray-200">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-gray-500 sm:flex-row sm:px-6">
                <Logo />
                <div className="flex gap-6">
                    <Link to="/login" className="transition-colors hover:text-gray-900">Log in</Link>
                    <Link to="/register" className="transition-colors hover:text-gray-900">Register</Link>
                </div>
                <p>© {new Date().getFullYear()} SupportDesk AI</p>
            </div>
        </footer>
    );
}

/* ───────────────────────── Small pieces ───────────────────────── */

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
    return (
        <div className="mx-auto max-w-2xl text-center">
            <p className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-blue-600">
                {eyebrow}
            </p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
            {text && <p className="mt-4 text-gray-600">{text}</p>}
        </div>
    );
}

/* Icons: small inline SVGs (no icon library needed) */
type IconProps = { className?: string };

function Svg({ className, children }: IconProps & { children: React.ReactNode }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {children}
        </svg>
    );
}
function ChatIcon(p: IconProps) {
    return <Svg {...p}><path d="M8 10h8M8 14h5m-8 6 2.5-3H19a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2" /></Svg>;
}
function CheckIcon(p: IconProps) {
    return <Svg {...p}><path d="m5 13 4 4L19 7" /></Svg>;
}
function ArrowIcon(p: IconProps) {
    return <Svg {...p}><path d="M5 12h14m-6-6 6 6-6 6" /></Svg>;
}
function DocIcon(p: IconProps) {
    return <Svg {...p}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4" /></Svg>;
}
function PaletteIcon(p: IconProps) {
    return <Svg {...p}><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.9 1.5-1.6 0-.9-.7-1.4-.7-2.3 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="8" r="1" /></Svg>;
}
function CodeIcon(p: IconProps) {
    return <Svg {...p}><path d="m8 8-4 4 4 4m8-8 4 4-4 4M14 5l-4 14" /></Svg>;
}
function ShieldIcon(p: IconProps) {
    return <Svg {...p}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></Svg>;
}
function ChartIcon(p: IconProps) {
    return <Svg {...p}><path d="M4 20V10m6 10V4m6 16v-7m4 7H2" /></Svg>;
}
function UsersIcon(p: IconProps) {
    return <Svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" /></Svg>;
}
function LockIcon(p: IconProps) {
    return <Svg {...p}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></Svg>;
}
function SendIcon({ className }: IconProps) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" />
        </svg>
    );
}
