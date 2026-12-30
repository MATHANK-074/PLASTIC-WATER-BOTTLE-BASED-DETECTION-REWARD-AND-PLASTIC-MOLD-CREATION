import { useState } from "react";
import DashboardLayout from "./components/layout/DashboardLayout";
import { useDebounce } from "./hooks/useDebounce";
import CollectionsPage from "./pages/CollectionsPage";
import DashboardPage from "./pages/DashboardPage";
import MachinesPage from "./pages/MachinesPage";
import PaymentsPage from "./pages/PaymentsPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import UsersPage from "./pages/UsersPage";

const PLACEHOLDER_META = {
  analytics: {
    title: "Analytics & Reports",
    description:
      "Export sustainability metrics, PET recovery trends, and monthly summaries.",
  },
  settings: {
    title: "Settings",
    description:
      "Configure reward rates, kiosk thresholds, and admin portal preferences.",
  },
};

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [searchQuery, setSearchQuery] = useState("");

  const debouncedSearch = useDebounce(searchQuery, 150);

  function renderPage() {
    if (activePage === "dashboard") {
      return <DashboardPage searchQuery={debouncedSearch} />;
    }
    if (activePage === "users") {
      return <UsersPage searchQuery={debouncedSearch} />;
    }
    if (activePage === "collections") {
      return <CollectionsPage searchQuery={debouncedSearch} />;
    }
    if (activePage === "payments") {
      return <PaymentsPage searchQuery={debouncedSearch} />;
    }
    if (activePage === "machines") {
      return <MachinesPage searchQuery={debouncedSearch} />;
    }
    const placeholder = PLACEHOLDER_META[activePage];
    if (placeholder) {
      return (
        <PlaceholderPage
          title={placeholder.title}
          description={placeholder.description}
          onBackToDashboard={() => setActivePage("dashboard")}
        />
      );
    }
    return <DashboardPage searchQuery={debouncedSearch} />;
  }

  return (
    <DashboardLayout
      activePage={activePage}
      onSelectPage={setActivePage}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {renderPage()}
    </DashboardLayout>
  );
}
