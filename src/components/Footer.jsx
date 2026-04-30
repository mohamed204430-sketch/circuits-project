function GithubMark({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-1.97c-3.2.7-3.87-1.54-3.87-1.54-.52-1.32-1.27-1.67-1.27-1.67-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.75 2.68 1.24 3.34.95.1-.74.4-1.24.73-1.53-2.55-.29-5.24-1.27-5.24-5.66 0-1.25.45-2.27 1.18-3.07-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.15 1.17a10.95 10.95 0 0 1 5.74 0c2.18-1.48 3.14-1.17 3.14-1.17.62 1.58.23 2.75.11 3.04.74.8 1.18 1.82 1.18 3.07 0 4.4-2.69 5.36-5.25 5.65.41.36.78 1.05.78 2.13v3.16c0 .31.21.67.8.55C20.21 21.39 23.5 17.08 23.5 12 23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

export default function Footer() {
  return (
    <footer
      id="footer"
      className="bg-bgdark text-textp border-t border-white/10"
    >
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-20 md:py-28 grid grid-cols-1 md:grid-cols-3 gap-12 items-start">
        {/* left — newsletter */}
        <div>
          <p className="uppercase tracking-widest3 text-xs text-mint mb-4">
            Circuits Newsletter
          </p>
          <h3 className="font-serif italic font-normal text-3xl md:text-4xl leading-tight tracking-[-0.01em] mb-4">
            Stay updated on our final year journey.
          </h3>
          <p className="text-textp/70 mb-6 text-sm">
            One letter per tool. No spam. Unsubscribe whenever.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              alert("Thanks — we'll be in touch.");
            }}
            className="flex border border-white/15 rounded-full overflow-hidden"
          >
            <input
              type="email"
              required
              placeholder="your@email.com"
              className="flex-1 bg-transparent px-5 py-3 outline-none text-sm placeholder:text-muted"
            />
            <button
              type="submit"
              className="bg-mint text-bgdark px-6 uppercase tracking-widest2 text-xs font-medium hover:bg-mint/85 transition-colors"
            >
              Subscribe
            </button>
          </form>
        </div>

        {/* center — github + team */}
        <div className="text-center">
          <p className="uppercase tracking-widest3 text-xs text-mint mb-6">
            The Team
          </p>
          <p className="font-serif italic font-normal text-2xl md:text-3xl tracking-[-0.01em] mb-6">
            Software Engineering · Class of 2026
          </p>
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-3 border border-white/20 rounded-full px-5 py-2.5 hover:bg-white/5 transition-colors"
          >
            <GithubMark size={18} />
            <span className="uppercase tracking-widest2 text-xs">
              View on GitHub
            </span>
          </a>
        </div>

        {/* right — circular badge */}
        <div className="flex md:justify-end">
          <div className="relative w-44 h-44">
            <svg
              viewBox="0 0 200 200"
              className="absolute inset-0 w-full h-full text-mint animate-[spin_30s_linear_infinite]"
            >
              <defs>
                <path
                  id="circle-text"
                  d="M 100,100 m -78,0 a 78,78 0 1,1 156,0 a 78,78 0 1,1 -156,0"
                />
              </defs>
              <text
                fill="currentColor"
                fontSize="11"
                fontFamily="Inter, sans-serif"
                letterSpacing="6"
                style={{ textTransform: "uppercase" }}
              >
                <textPath href="#circle-text" startOffset="0">
                  CIRCUITS · MAGAZINE · VOL 01 · 2025 ·
                </textPath>
              </text>
            </svg>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 px-6 md:px-12 py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-muted uppercase tracking-widest2">
        <span>© 2025 · All Rights Reserved</span>
        <span>Final Year Project · Computer Engineering</span>
        <span>Designed for Engineers &amp; Innovators</span>
      </div>
    </footer>
  );
}
