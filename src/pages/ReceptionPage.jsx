import { useEffect, useRef, useState } from "react";
import { ref, onValue, update } from "firebase/database";
import { db } from "../service/firebase";
import { exportOrdersReport } from "../utils/report";

const STORAGE_KEY = "reception_history_v1";

const estadoColor = {
  pendiente: "bg-amber-100 text-amber-800 border-amber-300",
  preparando: "bg-blue-100 text-blue-800 border-blue-300",
  listo: "bg-emerald-100 text-emerald-800 border-emerald-300",
  entregado: "bg-stone-100 text-stone-700 border-stone-300",
};

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

export default function ReceptionPage() {
  const [orders, setOrders] = useState([]);
  const [history, setHistory] = useState(loadHistory);
  const prevCount = useRef(0);
  const firstLoad = useRef(true);

  useEffect(() => {
    const unsub = onValue(ref(db, "pedidos"), (snapshot) => {
      const data = snapshot.val() || {};
      const list = Object.entries(data)
        .map(([id, v]) => ({ id, ...v }))
        .filter((o) => !o.pagado)
        .sort((a, b) => a.creadoEn - b.creadoEn);

      firstLoad.current = false;
      prevCount.current = list.length;
      setOrders(list);
    });
    return unsub;
  }, []);

  const marcarPagado = async (o) => {
    const updates = { pagado: true, pagadoEn: Date.now() };
    await update(ref(db, `pedidos/${o.id}`), updates);

    if (!history.some((h) => h.id === o.id)) {
      const entry = { ...o, ...updates };
      const newHist = [...history, entry];
      setHistory(newHist);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newHist));
    }
  };

  const descargarReporte = async () => {
    await exportOrdersReport(history, {
      tipo: "recepcion",
      restaurante: "La Buena Mesa",
    });
  };

  const cerrarDia = async () => {
    if (history.length === 0) {
      alert("No hay pedidos en el historial.");
      return;
    }
    if (
      !confirm(
        `¿Cerrar el día? Se descargará el reporte con ${history.length} pedidos y se limpiará el historial local.`,
      )
    )
      return;
    await exportOrdersReport(history, {
      tipo: "recepcion",
      restaurante: "La Buena Mesa",
    });
    setTimeout(() => {
      setHistory([]);
      localStorage.removeItem(STORAGE_KEY);
    }, 1000);
  };
  const totalHist = history.reduce(
    (s, o) =>
      s + (o.items || []).reduce((ss, it) => ss + it.precio * it.cantidad, 0),
    0,
  );

  return (
    <div className="max-w-5xl mx-auto p-4 pb-40">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recepción</h1>
          <p className="text-sm text-slate-500">
            {orders.length === 0
              ? "Sin pedidos pendientes de pago."
              : `${orders.length} pedido${orders.length !== 1 ? "s" : ""} por cobrar`}
          </p>
        </div>
        <span className="text-xs bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full font-semibold">
          ● En vivo
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-slate-400">
          Todos los pedidos están pagados.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map((o) => {
            const total = o.items.reduce(
              (s, i) => s + i.precio * i.cantidad,
              0,
            );
            return (
              <div
                key={o.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col"
              >
                <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
                  <div className="font-bold">Mesa {o.mesa}</div>
                  <div className="text-xs text-slate-300">
                    {new Date(o.creadoEn).toLocaleTimeString("es-PE", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
                <div
                  className={`text-xs font-semibold px-4 py-1.5 border-b ${estadoColor[o.estado] || estadoColor.pendiente}`}
                >
                  COCINA: {o.estado?.toUpperCase()}
                </div>
                <ul className="p-4 space-y-2 flex-1">
                  {o.items.map((it, i) => (
                    <li key={i}>
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold text-slate-900">
                          {it.cantidad}× {it.nombre}
                        </span>
                        <span className="text-slate-500">
                          S/ {(it.precio * it.cantidad).toFixed(2)}
                        </span>
                      </div>
                      {it.notas && (
                        <div className="text-xs text-red-600 mt-0.5">
                          📝 {it.notas}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="px-4 py-2 border-t border-slate-100 flex justify-between text-sm font-bold text-slate-900">
                  <span>Total a cobrar</span>
                  <span>S/ {total.toFixed(2)}</span>
                </div>
                <div className="p-3">
                  <button
                    onClick={() => marcarPagado(o)}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-lg text-sm font-semibold"
                  >
                    ✓ Marcar como pagado
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer con resumen + reporte */}
      <div className="fixed bottom-0 left-0 right-0 bg-slate-900 text-white shadow-2xl">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="text-xs text-slate-300">Hoy cobrados</div>
            <div className="font-bold">
              {history.length} pedido{history.length !== 1 ? "s" : ""} · S/{" "}
              {totalHist.toFixed(2)}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={descargarReporte}
              disabled={history.length === 0}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 px-4 py-2 rounded-lg text-sm font-semibold"
            >
              Descargar CSV
            </button>
            <button
              onClick={cerrarDia}
              disabled={history.length === 0}
              className="bg-white/10 hover:bg-white/20 disabled:opacity-40 px-4 py-2 rounded-lg text-sm font-semibold"
            >
              Cerrar día
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
