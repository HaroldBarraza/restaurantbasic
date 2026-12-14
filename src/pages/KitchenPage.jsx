import { useEffect, useRef, useState } from "react";
import { ref, onValue, update } from "firebase/database";
import { db } from "../service/firebase";
import { exportOrdersReport } from "../utils/report";

const STORAGE_KEY = "kitchen_history_v1";

const estadoColor = {
  pendiente: "bg-amber-100 text-amber-800 border-amber-300",
  preparando: "bg-blue-100 text-blue-800 border-blue-300",
  listo: "bg-emerald-100 text-emerald-800 border-emerald-300",
};

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch (e) {}
}

function notificar(mesa) {
  if (!("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification("Nuevo pedido", {
      body: `Mesa ${mesa} acaba de hacer un pedido`,
    });
  }
}

export default function KitchenPage() {
  const [orders, setOrders] = useState([]);
  const [history, setHistory] = useState(loadHistory);
  const [enabled, setEnabled] = useState(false);
  const prevCount = useRef(0);
  const firstLoad = useRef(true);

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    const unsub = onValue(ref(db, "pedidos"), (snapshot) => {
      const data = snapshot.val() || {};
      const list = Object.entries(data)
        .map(([id, v]) => ({ id, ...v }))
        .filter((o) => o.estado !== "entregado")
        .sort((a, b) => a.creadoEn - b.creadoEn);

      if (!firstLoad.current && list.length > prevCount.current) {
        const last = list[list.length - 1];
        beep();
        notificar(last.mesa);
      }
      firstLoad.current = false;
      prevCount.current = list.length;
      setOrders(list);
    });
    return unsub;
  }, []);

  const cambiarEstado = async (o, estado) => {
    const updates = { estado };
    if (estado === "entregado") updates.entregadoEn = Date.now();
    await update(ref(db, `pedidos/${o.id}`), updates);

    if (estado === "entregado") {
      if (!history.some((h) => h.id === o.id)) {
        const entry = {
          ...o,
          estado: "entregado",
          entregadoEn: updates.entregadoEn,
        };
        const newHist = [...history, entry];
        setHistory(newHist);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newHist));
      }
    }
  };
  const descargarReporte = async () => {
    await exportOrdersReport(history, {
      tipo: "cocina",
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
      tipo: "cocina",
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

  if (!enabled) {
    return (
      <div className="max-w-md mx-auto p-6 mt-10">
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 text-center">
          <div className="text-5xl mb-4">🍳</div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">
            Pantalla de cocina
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            Pulsa el botón para activar las notificaciones de nuevos pedidos.
          </p>
          <button
            onClick={() => {
              beep();
              setEnabled(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl font-semibold w-full"
          >
            Activar cocina
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4 pb-40">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cocina</h1>
          <p className="text-sm text-slate-500">
            {orders.length === 0
              ? "Sin pedidos activos."
              : `${orders.length} pedido${orders.length !== 1 ? "s" : ""} en curso`}
          </p>
        </div>
        <span className="text-xs bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full font-semibold">
          ● En vivo
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-slate-400">
          Esperando pedidos…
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
                  className={`text-xs font-semibold px-4 py-1.5 border-b ${estadoColor[o.estado]}`}
                >
                  {o.estado.toUpperCase()}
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
                  <span>Total</span>
                  <span>S/ {total.toFixed(2)}</span>
                </div>
                <div className="p-3 flex gap-2">
                  {o.estado === "pendiente" && (
                    <button
                      onClick={() => cambiarEstado(o, "preparando")}
                      className="flex-1 bg-amber-500 hover:bg-amber-400 text-white py-2 rounded-lg text-sm font-semibold"
                    >
                      Preparando
                    </button>
                  )}
                  {o.estado === "preparando" && (
                    <button
                      onClick={() => cambiarEstado(o, "listo")}
                      className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg text-sm font-semibold"
                    >
                      Listo
                    </button>
                  )}
                  {o.estado === "listo" && (
                    <button
                      onClick={() => cambiarEstado(o, "entregado")}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-lg text-sm font-semibold"
                    >
                      Entregado ✓
                    </button>
                  )}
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
            <div className="text-xs text-slate-300">Hoy procesados</div>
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
