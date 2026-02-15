import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Generator from "./pages/Generator";
import Gallery from "./pages/Gallery";
import NotFound from "./pages/NotFound";

function Header() {
  const [location, setLocation] = useLocation();

  const activeTab = location === "/gallery" ? "gallery" : "create";

  return (
    <header className="border-b border-yellow-500/30 bg-[#0a0a0a] px-6 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div
          className="flex items-center gap-3 cursor-pointer"
          onClick={() => setLocation("/")}
        >
          <img
            src="https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/qjMeQmnPqcHddvlV.png"
            alt="Zcash Logo"
            className="w-11 h-11 rounded-full shadow-lg shadow-yellow-400/20"
          />
          <div>
            <h1 className="text-2xl font-black tracking-wider">
              <span className="text-yellow-400">ZCASH</span>{" "}
              <span className="text-white italic">PFP GENERATOR</span>
            </h1>
            <p className="text-xs tracking-[0.3em] text-gray-400 uppercase">
              Community Identity
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setLocation("/")}
            className={`px-5 py-2.5 text-base font-bold rounded-md transition-all ${
              activeTab === "create"
                ? "bg-yellow-400 text-black shadow-lg shadow-yellow-400/20"
                : "border border-gray-700 text-gray-300 hover:border-yellow-400 hover:text-yellow-400"
            }`}
          >
            &#9881; GENERATOR
          </button>
          <button
            onClick={() => setLocation("/gallery")}
            className={`px-5 py-2.5 text-base font-bold rounded-md transition-all ${
              activeTab === "gallery"
                ? "bg-yellow-400 text-black shadow-lg shadow-yellow-400/20"
                : "border border-gray-700 text-gray-300 hover:border-yellow-400 hover:text-yellow-400"
            }`}
          >
            &#9783; LEDGER
          </button>
        </div>
      </div>
    </header>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Generator} />
      <Route path="/gallery" component={Gallery} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <div className="min-h-screen bg-[#0a0a0a] text-white">
            <Header />
            <main className="max-w-7xl mx-auto px-6 py-4">
              <Router />
            </main>
          </div>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
