import { useState } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { LanguageProvider } from "@/contexts/language-context";
import { ErrorBoundary } from "@/components/error-boundary";

// Pages
import NotFound from "@/pages/not-found";
import Inventory from "@/pages/inventory";
import Analytics from "@/pages/analytics";
import Finance from "@/pages/finance";
import Settings from "@/pages/settings";
import Predictions from "@/pages/predictions";
import UserManagement from "@/pages/user-management";
import Wiki from "@/pages/wiki";
import ConfigAiRules from "@/pages/ConfigAiRules"; // <-- sudah kamu import

// Loader
import KasualLoader from "@/components/KasualLoader";

// Chat Widget
import ChatWidget from "@/components/ChatWidget";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Inventory} />
      <Route path="/analytics" component={Analytics} />
      <Route path="/finance" component={Finance} />
      <Route path="/predictions" component={Predictions} />
      <Route path="/settings" component={Settings} />
      <Route path="/users" component={UserManagement} />
      <Route path="/help" component={Wiki} />

      {/* === AI CONFIG PAGE === */}
      <Route path="/config-ai" component={ConfigAiRules} />

      {/* fallback */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [loadingDone, setLoadingDone] = useState(false);

  return (
    <>
      {!loadingDone && <KasualLoader onDone={() => setLoadingDone(true)} />}

      {loadingDone && (
        <ErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <LanguageProvider>
              <ThemeProvider defaultTheme="light">
                <TooltipProvider>
                  <Toaster />
                  <Router />
                  <ChatWidget />
                </TooltipProvider>
              </ThemeProvider>
            </LanguageProvider>
          </QueryClientProvider>
        </ErrorBoundary>
      )}
    </>
  );
}

export default App;
