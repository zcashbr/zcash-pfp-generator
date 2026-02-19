import { useEffect } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Generator from "./pages/Generator";
import NotFound from "./pages/NotFound";
import { LanguageSelector } from "./components/LanguageSelector";
import { useLanguage } from "./contexts/LanguageContext";

function Header() {
  const { t } = useLanguage();
  return (
    <header className="border-b border-yellow-500/30 bg-[#0a0a0a] px-6 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/qjMeQmnPqcHddvlV.png"
            alt="Zcash Logo"
            className="w-11 h-11 rounded-full shadow-lg shadow-yellow-400/20"
          />
          <div>
            <h1 className="text-2xl font-black tracking-wider">
              <span className="text-yellow-400">{t('header.title').split(' ')[0]}</span>{" "}
              <span className="text-white italic">{t('header.title').split(' ').slice(1).join(' ')}</span>
            </h1>
            <p className="text-xs tracking-[0.3em] text-gray-400 uppercase">
              {t('header.subtitle')}
            </p>
          </div>
        </div>
        <LanguageSelector />
      </div>
    </header>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Generator} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  useEffect(() => {
    document.title = "Zcash PFP Generator | AI Avatar Builder for Zcash";
  }, []);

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
