import { useState, useMemo, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { ref, push, set } from "firebase/database";
import { db } from "../service/firebase";
import MENU from "../data/menu.json";

export default function MenuPage() {
  const [params] = useSearchParams();
  const mesaUrl = params.get("mesa");

  const [mesa, setMesa] = useState(mesaUrl ? parseInt(mesaUrl, 10) : null);
  const [cart, setCart] = useState({});
  const [cartOpen, setCartOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [activeCat, setActiveCat] = useState(MENU.categorias[0]?.nombre);
  const catRefs = useRef({});

  useEffect(() => {
    const onScroll = () => {
      const positions = MENU.categorias.map((c) => ({
        nombre: c.nombre,
        top: catRefs.current[c.nombre]?.getBoundingClientRect().top ?? Infinity,
      }));
      const visible = positions.filter((p) => p.top <= 120).pop();
      if (visible) setActiveCat(visible.nombre);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToCat = (nombre) => {
    const el = catRefs.current[nombre];
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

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
        pagado: false,
        creadoEn: Date.now(),
      });
      setCart({});
      setCartOpen(false);
      setSent(true);
    } catch (err) {
      console.error("[ERROR enviar]", err);
      alert(`Error: ${err.message || "desconocido"}`);
    } finally {
      setSending(false);
    }
  };

  if (!mesa) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center p-6">
        <div className="bg-white w-full max-w-md p-10 border border-stone-200">
          <div className="text-center mb-8">
            <div className="text-[10px] tracking-[0.4em] uppercase text-gold mb-3">
              Bienvenido
            </div>
            <h1 className="font-serif text-3xl text-ink">
              {MENU.restaurante?.nombre || "Carta"}
            </h1>
            <p className="text-xs tracking-[0.2em] uppercase text-stone-500 mt-2">
              {MENU.restaurante?.lema || "Selecciona tu mesa"}
            </p>
          </div>
          <p className="text-xs tracking-[0.2em] uppercase text-stone-400 text-center mb-4">
            Selecciona tu mesa
          </p>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
              <button
                key={n}
                onClick={() => setMesa(n)}
                className="aspect-square border border-stone-200 text-ink font-serif text-lg hover:bg-ink hover:text-cream transition"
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
      <div className="min-h-screen bg-cream flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 border border-gold rounded-full flex items-center justify-center mx-auto mb-8">
            <svg
              className="w-10 h-10 text-gold"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4.5 12.75l6 6 9-13.5"
              />
            </svg>
          </div>
          <div className="text-[10px] tracking-[0.4em] uppercase text-gold mb-3">
            Pedido recibido
          </div>
          <h2 className="font-serif text-3xl text-ink mb-4">
            Gracias por su preferencia
          </h2>
          <p className="text-sm text-stone-500 leading-relaxed mb-8">
            Su orden ha sido enviada a nuestra cocina. En breve uno de nuestros
            anfitriones se acercará a su mesa.
          </p>
          <button
            onClick={() => setSent(false)}
            className="border border-ink text-ink text-xs tracking-[0.25em] uppercase px-8 py-3 hover:bg-ink hover:text-cream transition"
          >
            Ordenar nuevamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream pb-32">
      <header className="border-b border-stone-200 bg-cream">
        <div className="max-w-3xl mx-auto px-6 py-10 text-center">
          <div className="text-[10px] tracking-[0.4em] uppercase text-gold mb-3">
            Mesa {mesa}
          </div>
          <h1 className="font-serif text-4xl text-ink leading-tight">
            {MENU.restaurante?.nombre || "Carta"}
          </h1>
          <div className="flex items-center justify-center gap-3 mt-3">
            <span className="h-px w-8 bg-gold/50" />
            <p className="text-[10px] tracking-[0.3em] uppercase text-stone-500">
              {MENU.restaurante?.lema || "Selección del chef"}
            </p>
            <span className="h-px w-8 bg-gold/50" />
          </div>
        </div>
      </header>

      {/* Nav de categorías sticky */}
      <nav className="sticky top-0 z-30 bg-cream/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-3xl mx-auto px-4 py-3 flex gap-8 overflow-x-auto no-scrollbar">
          {MENU.categorias.map((cat) => (
            <button
              key={cat.nombre}
              onClick={() => scrollToCat(cat.nombre)}
              className={`text-[11px] tracking-[0.25em] uppercase whitespace-nowrap py-2 border-b transition-all duration-300 ${
                activeCat === cat.nombre
                  ? "border-gold text-ink"
                  : "border-transparent text-stone-400 hover:text-ink"
              }`}
            >
              {cat.nombre}
            </button>
          ))}
        </div>
      </nav>

      {/* Secciones de platos */}
      <main className="max-w-3xl mx-auto px-5">
        {MENU.categorias.map((cat) => (
          <section
            key={cat.nombre}
            ref={(el) => (catRefs.current[cat.nombre] = el)}
            className="pt-12 pb-4"
          >
            <div className="flex items-baseline justify-between mb-8">
              <h2 className="font-serif text-2xl text-ink">{cat.nombre}</h2>
              <span className="text-[10px] tracking-[0.25em] uppercase text-stone-400">
                {cat.platos.length} platos
              </span>
            </div>

            <div className="grid gap-8 sm:gap-10">
              {cat.platos.map((p) => (
                <article key={p.id} className="group">
                  <div className="relative aspect-16/10 overflow-hidden bg-stone-100 mb-4">
                    <img
                      src={p.imagen}
                      alt={p.nombre}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-900 ease-out group-hover:scale-105"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                    {p.destacado && (
                      <div className="absolute top-3 left-3 bg-ink/90 backdrop-blur text-cream text-[9px] tracking-[0.3em] uppercase px-3 py-1.5">
                        {p.destacado}
                      </div>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between gap-4 mb-2">
                    <h3 className="font-serif text-xl text-ink leading-snug">
                      {p.nombre}
                    </h3>
                    <div className="font-serif text-lg text-ink whitespace-nowrap">
                      S/&nbsp;{p.precio.toFixed(2)}
                    </div>
                  </div>

                  <p className="text-sm text-stone-500 leading-relaxed mb-3">
                    {p.descripcion}
                  </p>

                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3 text-[10px] tracking-[0.2em] uppercase text-stone-400">
                      {p.caracteristicas?.map((c) => (
                        <span key={c}>{c}</span>
                      ))}
                      {p.alergenos?.length > 0 && (
                        <span className="text-red-700/60">
                          Alérgenos: {p.alergenos.join(" · ")}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => addToCart(p)}
                      className="border border-ink text-ink text-[10px] tracking-[0.3em] uppercase px-5 py-2.5 hover:bg-ink hover:text-cream transition-colors duration-300"
                    >
                      Añadir
                    </button>
                  </div>

                  <div className="mt-8 h-px bg-stone-200" />
                </article>
              ))}
            </div>
          </section>
        ))}

        <footer className="text-center py-16 text-[10px] tracking-[0.3em] uppercase text-stone-400">
          Gracias por visitarnos
        </footer>
      </main>

      {/* Barra flotante de carrito */}
      {!cartOpen && count > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-ink text-cream z-20 shadow-2xl">
          <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between">
            <div>
              <div className="text-[10px] tracking-[0.3em] uppercase text-cream/60 mb-0.5">
                {count} {count === 1 ? "plato" : "platos"}
              </div>
              <div className="font-serif text-2xl">S/ {total.toFixed(2)}</div>
            </div>
            <button
              onClick={() => setCartOpen(true)}
              className="bg-gold text-ink text-[10px] tracking-[0.3em] uppercase px-6 py-3 hover:bg-cream transition-colors duration-300"
            >
              Ver pedido
            </button>
          </div>
        </div>
      )}

      {/* Drawer del carrito */}
      {cartOpen && (
        <div className="fixed inset-0 z-50" onClick={() => setCartOpen(false)}>
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" />
          <div
            className="absolute right-0 top-0 bottom-0 bg-cream w-full max-w-md shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-6 border-b border-stone-200 flex items-start justify-between">
              <div>
                <div className="text-[10px] tracking-[0.3em] uppercase text-gold mb-1">
                  Mesa {mesa}
                </div>
                <h2 className="font-serif text-2xl text-ink">Su pedido</h2>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                className="text-stone-400 text-2xl leading-none mt-1"
              >
                ×
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              {items.length === 0 ? (
                <div className="text-center py-16">
                  <p className="text-[10px] tracking-[0.3em] uppercase text-stone-400">
                    Su pedido está vacío
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {items.map(({ plato, cantidad, notas }) => (
                    <div
                      key={plato.id}
                      className="pb-6 border-b border-stone-200 last:border-0"
                    >
                      <div className="flex justify-between items-start gap-3 mb-2">
                        <h4 className="font-serif text-lg text-ink leading-tight">
                          {plato.nombre}
                        </h4>
                        <span className="font-serif text-ink whitespace-nowrap">
                          S/ {(plato.precio * cantidad).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mb-3">
                        <button
                          onClick={() => decFromCart(plato.id)}
                          className="w-7 h-7 border border-stone-300 text-ink text-sm hover:bg-ink hover:text-cream transition"
                        >
                          −
                        </button>
                        <span className="text-sm w-6 text-center font-medium">
                          {cantidad}
                        </span>
                        <button
                          onClick={() => addToCart(plato)}
                          className="w-7 h-7 border border-stone-300 text-ink text-sm hover:bg-ink hover:text-cream transition"
                        >
                          +
                        </button>
                      </div>
                      <input
                        value={notas}
                        onChange={(e) => setNotas(plato.id, e.target.value)}
                        placeholder="Notas para la cocina (opcional)"
                        className="w-full text-xs bg-transparent border-b border-stone-300 py-2 focus:outline-none focus:border-gold placeholder:text-stone-400"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-6 border-t border-stone-200 bg-cream">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-[10px] tracking-[0.3em] uppercase text-stone-500">
                  Total
                </span>
                <span className="font-serif text-2xl text-ink">
                  S/ {total.toFixed(2)}
                </span>
              </div>
              <p className="text-[10px] tracking-wider text-stone-400 mb-4">
                Precio referencial. El cobro se realiza en mesa.
              </p>
              <button
                onClick={enviar}
                disabled={count === 0 || sending}
                className="w-full bg-ink text-cream text-[11px] tracking-[0.3em] uppercase py-4 hover:bg-gold hover:text-ink disabled:opacity-40 transition-colors duration-300"
              >
                {sending ? "Enviando…" : "Enviar a cocina"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
