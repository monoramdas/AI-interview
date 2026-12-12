import { Link } from "react-router-dom";

const features = [
  {
    number: "01",
    title: "Practice with your CV",
    description: "Get interview questions shaped around your experience and the role you want.",
  },
  {
    number: "02",
    title: "Answer out loud",
    description: "Practice speaking naturally while the interviewer guides you through each question.",
  },
  {
    number: "03",
    title: "Review your feedback",
    description: "See a clear summary of your answers, strengths, and areas to improve.",
  },
];

function Landing() {
  return (
    <div className="min-h-full bg-white">
      <section className="overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-50">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3 py-1.5 text-sm font-medium text-blue-700 shadow-sm">
              AI-powered interview practice
            </p>
            <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-gray-950 sm:text-5xl lg:text-6xl">
              Make your next interview feel familiar.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-gray-600">
              Practice with questions based on your CV, answer in your own words, and get
              feedback that helps you prepare with confidence.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/upload"
                className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Start an interview
              </Link>
              <Link
                to="/signup"
                className="rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-800 transition hover:border-gray-400 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Create an account
              </Link>
            </div>
            <p className="mt-4 text-sm text-gray-500">
              Start practicing by uploading your CV. No account is required to try an interview.
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-lg">
            <div className="absolute -left-8 -top-8 h-32 w-32 rounded-full bg-blue-200/50 blur-3xl" />
            <div className="absolute -bottom-8 -right-8 h-40 w-40 rounded-full bg-indigo-200/60 blur-3xl" />
            <div className="relative rounded-2xl border border-gray-200 bg-white p-5 shadow-xl shadow-blue-900/10 sm:p-7">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div>
                  <p className="text-sm font-semibold text-gray-900">Interview preview</p>
                  <p className="mt-1 text-xs text-gray-500">A practice session tailored to you</p>
                </div>
                <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                  Ready
                </span>
              </div>

              <div className="py-7">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                  Sample question
                </p>
                <p className="mt-3 text-xl font-semibold leading-8 text-gray-900">
                  Tell me about a project where you solved a challenging problem.
                </p>
              </div>

              <div className="rounded-xl bg-gray-50 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                      <path
                        d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                      <path
                        d="M19 11a7 7 0 0 1-14 0m7 7v3m-4 0h8"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Your turn to answer</p>
                    <p className="text-xs text-gray-500">Take a moment to think it through</p>
                  </div>
                  <div className="ml-auto flex h-8 items-center gap-1" aria-hidden="true">
                    <span className="h-3 w-1 rounded-full bg-blue-300" />
                    <span className="h-5 w-1 rounded-full bg-blue-500" />
                    <span className="h-7 w-1 rounded-full bg-blue-400" />
                    <span className="h-4 w-1 rounded-full bg-blue-300" />
                    <span className="h-6 w-1 rounded-full bg-blue-500" />
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="text-lg font-bold text-gray-900">CV</p>
                  <p className="mt-1 text-xs text-gray-500">Personalized</p>
                </div>
                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="text-lg font-bold text-gray-900">Voice</p>
                  <p className="mt-1 text-xs text-gray-500">Practice</p>
                </div>
                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="text-lg font-bold text-gray-900">Report</p>
                  <p className="mt-1 text-xs text-gray-500">Feedback</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">
            Prepare with purpose
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
            From preparation to confident answers
          </h2>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.number} className="rounded-xl border border-gray-200 bg-white p-6">
              <span className="text-sm font-semibold text-blue-600">{feature.number}</span>
              <h3 className="mt-4 text-lg font-semibold text-gray-900">{feature.title}</h3>
              <p className="mt-2 leading-7 text-gray-600">{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-gray-200 bg-gray-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Ready to practice?</h2>
            <p className="mt-1 text-sm text-gray-600">
              Upload your CV and start a mock interview.
            </p>
          </div>
          <Link
            to="/upload"
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            Start an interview
          </Link>
        </div>
      </section>
    </div>
  );
}

export default Landing;
