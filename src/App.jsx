import KitchenPage from "./pages/KitchenPage";
import MenuPage from "./pages/MenuPage";
import "./App.css";

function App() {
  return (
    <Routes>
      <Route path="/" element={<MenuPage />} />
      <Route path="/cocina" element={<KitchenPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
