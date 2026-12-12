import { useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ref, push, set, serverTimestamp } from "firebase/database";
import { db } from "../services/firebase";
import MENU from "../data/menu.json";

export default function MenuPage() {
  const [params] = useSearchParams();
  const mesaUrl = params.get("mesa");

  const [mesa, setMesa] = useState(mesaUrl ? parseInt(mesaUrl, 10) : null);
  const [cart, setCart] = useState({});
  const [cartOpen, setCartOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  const addToCart = (plato) =>
    setCart((prev) => {
      const cur = prev[plato.id];
      return {
        ...prev,
        [plato.id]: {
          plato,
          cantidad: (cur?.cantidad || 0) + 1,
          notas: cur?.notas || "",
        },
      };
    });

  const decFromCart = (id) =>
    setCart((prev) => {
      const cur = prev[id];
      if (!cur) return prev;
      if (cur.cantidad <= 1) {
        const { [id]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: { ...cur, cantidad: cur.cantidad - 1 } };
    });

  const setNotas = (id, notas) =>
    setCart((prev) =>
      prev[id] ? { ...prev, [id]: { ...prev[id], notas } } : prev,
    );

  const items = useMemo(() => Object.values(cart), [cart]);
  const total = items.reduce((s, i) => s + i.plato.precio * i.cantidad, 0);
  const count = items.reduce((s, i) => s + i.cantidad, 0);

  const enviar = async () => {
    if (!mesa || count === 0 || sending) return;
    setSending(true);
    try {
      const orderRef = push(ref(db, "pedidos"));
      await set(orderRef, {
        mesa,
        items: items.map((i) => ({
          nombre: i.plato.nombre,
          cantidad: i.cantidad,
          notas: i.notas || "",
          precio: i.plato.precio,
        })),
        estado: "pendiente",
        creadoEn: Date.now(),
      });
      setCart({});
      setCartOpen(false);
      setSent(true);
    } catch (err) {
      console.error(err);
      alert("No se pudo enviar el pedido. Revisa tu conexión.");
    } finally {
      setSending(false);
    }
  };

  if (!mesa) {
    return (
      <div className="max-w-md mx-auto p-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <h1 className="text-2xl font-bold text-slate-900 mb-1">
            Selecciona tu mesa
          </h1>
          <p className="text-slate-500 text-sm mb-5">
            Normalmente esto se abre solo al escanear el QR.
          </p>
          <div className="grid grid-cols-4 gap-3">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button
                key={n}
                onClick={() => setMesa(n)}
                className="py-4 rounded-xl bg-slate-100 hover:bg-emerald-500 hover:text-white font-semibold transition"
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (sent) {
    return (
      <div className="max-w-md mx-auto p-6 mt-10">
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 text-center">
          <div className="text-5xl mb-4">✅</div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">
            Pedido enviado
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            Tu pedido está en la cocina. Espera en tu mesa, pronto te
            atenderemos.
          </p>
          <button
            onClick={() => setSent(false)}
            className="bg-slate-900 text-white px-5 py-2.5 rounded-lg font-semibold"
          >
            Pedir algo más
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-4 pb-28">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-xs text-slate-500">Estás en</div>
          <div className="text-xl font-bold text-slate-900">Mesa {mesa}</div>
        </div>
        <button
          onClick={() => {
            setMesa(null);
            setCart({});
          }}
          className="text-sm text-slate-500 underline"
        >
          Cambiar mesa
        </button>
      </div>

      {MENU.categorias.map((cat) => (
        <section key={cat.nombre} className="mb-6">
          <h2 className="font-bold text-slate-700 mb-2">{cat.nombre}</h2>
          <div className="space-y-2">
            {cat.platos.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 flex justify-between gap-3"
              >
                <div className="flex-1">
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-semibold text-slate-900">{p.nombre}</h3>
                    <span className="font-bold text-emerald-600">
                      S/ {p.precio.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 mt-0.5">
                    {p.descripcion}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {p.caracteristicas.map((c) => (
                      <span
                        key={c}
                        className="text-[10px] uppercase tracking-wide bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full"
                      >
                        {c}
                      </span>
                    ))}
                    {p.alergenos.length > 0 && (
                      <span className="text-[10px] uppercase tracking-wide bg-red-50 text-red-600 px-2 py-0.5 rounded-full">
                        ⚠ {p.alergenos.join(", ")}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => addToCart(p)}
                  className="self-center bg-slate-900 text-white w-9 h-9 rounded-full font-bold text-lg leading-none hover:bg-emerald-600 transition"
                >
                  +
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}

      {!cartOpen && count > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-slate-900 text-white p-4 flex items-center justify-between z-20 shadow-2xl">
          <div>
            <div className="text-xs text-slate-300">
              {count} ítem{count !== 1 && "s"}
            </div>
            <div className="font-bold text-lg">S/ {total.toFixed(2)}</div>
          </div>
          <button
            onClick={() => setCartOpen(true)}
            className="bg-emerald-500 hover:bg-emerald-400 px-5 py-2.5 rounded-lg font-semibold"
          >
            Ver pedido
          </button>
        </div>
      )}

      {cartOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900">
                Tu pedido — Mesa {mesa}
              </h3>
              <button
                onClick={() => setCartOpen(false)}
                className="text-slate-400 text-2xl leading-none"
              >
                ×
              </button>
            </div>

            {items.length === 0 ? (
              <p className="text-slate-500 text-sm py-6 text-center">
                Tu carrito está vacío.
              </p>
            ) : (
              <div className="space-y-3">
                {items.map(({ plato, cantidad, notas }) => (
                  <div
                    key={plato.id}
                    className="border border-slate-200 rounded-xl p-3"
                  >
                    <div className="flex justify-between items-center">
                      <div className="font-medium text-slate-900">
                        {plato.nombre}
                      </div>
                      <div className="font-semibold text-slate-900">
                        S/ {(plato.precio * cantidad).toFixed(2)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={() => decFromCart(plato.id)}
                        className="w-7 h-7 rounded-md bg-slate-100 font-bold"
                      >
                        −
                      </button>
                      <span className="text-sm w-6 text-center">
                        {cantidad}
                      </span>
                      <button
                        onClick={() => addToCart(plato)}
                        className="w-7 h-7 rounded-md bg-slate-100 font-bold"
                      >
                        +
                      </button>
                    </div>
                    <input
                      value={notas}
                      onChange={(e) => setNotas(plato.id, e.target.value)}
                      placeholder="Notas: sin cebolla, bien cocido..."
                      className="mt-2 w-full text-sm border border-slate-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-between mt-4 pt-4 border-t border-slate-200 font-bold text-slate-900">
              <span>Total</span>
              <span>S/ {total.toFixed(2)}</span>
            </div>

            <button
              onClick={enviar}
              disabled={count === 0 || sending}
              className="mt-4 w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white py-3 rounded-xl font-semibold transition"
            >
              {sending ? "Enviando…" : "Enviar a cocina →"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
