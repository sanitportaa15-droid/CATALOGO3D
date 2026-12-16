import { useMemo, useState } from "react";
import { ArrowRight, Box, Instagram, Menu, Minus, Plus, Search, ShoppingBag, Sparkles, X } from "lucide-react";

const products = [
  { id: 1, name: "Lámpara ondulada", category: "Decoración", price: 18500, description: "Diseño orgánico con ondas suaves para darle personalidad a cualquier espacio.", color: "sand", tag: "Más elegido" },
  { id: 2, name: "Organizador modular", category: "Organización", price: 8900, description: "Orden simple y funcional para tu escritorio o mesa de trabajo.", color: "lilac", tag: "Práctico" },
  { id: 3, name: "Porta sahumerios", category: "Decoración", price: 6500, description: "Una pieza minimalista para acompañar tus momentos de pausa.", color: "sage", tag: "Nuevo" },
  { id: 4, name: "Maceta geométrica", category: "Hogar", price: 7200, description: "Textura geométrica y líneas limpias para tus plantas favoritas.", color: "clay", tag: "" }
];
const money = (n) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);

function ProductVisual({ color }) {
  return <div className={`product-visual ${color}`}><div className="visual-object"><Box size={54} strokeWidth={1}/></div><span>IMPRESIÓN 3D</span></div>;
}

export default function App() {
  const [cart, setCart] = useState({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const categories = ["Todos", ...new Set(products.map(p => p.category))];
  const visible = products.filter(p =>
    (category === "Todos" || p.category === category) &&
    (p.name.toLowerCase().includes(query.toLowerCase()) || p.description.toLowerCase().includes(query.toLowerCase()))
  );
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = useMemo(() => products.reduce((sum, p) => sum + p.price * (cart[p.id] || 0), 0), [cart]);
  const add = id => setCart(old => ({ ...old, [id]: (old[id] || 0) + 1 }));
  const change = (id, delta) => setCart(old => {
    const next = { ...old, [id]: Math.max(0, (old[id] || 0) + delta) };
    if (!next[id]) delete next[id];
    return next;
  });
  const checkout = () => {
    const lines = products.filter(p => cart[p.id]).map(p => `• ${p.name} x${cart[p.id]} — ${money(p.price * cart[p.id])}`);
    const message = encodeURIComponent(`¡Hola! Quiero consultar por este pedido:\n\n${lines.join("\n")}\n\nTotal estimado: ${money(total)}\n\n¡Gracias!`);
    window.open(`https://wa.me/?text=${message}`, "_blank", "noopener,noreferrer");
  };

  return <div className="shell">
    <div className="announcement"><Sparkles size={13}/> DISEÑOS ÚNICOS · IMPRESOS BAJO PEDIDO</div>
    <header className="header">
      <a className="brand" href="#"><span className="brand-icon"><Box size={20}/></span><span>CATÁLOGO<span className="brand-muted">3D</span><small>OBJETOS CON OTRA DIMENSIÓN</small></span></a>
      <nav className={menuOpen ? "nav open" : "nav"}><a href="#catalogo" onClick={() => setMenuOpen(false)}>Catálogo</a><a href="#taller" onClick={() => setMenuOpen(false)}>El taller</a><a href="#contacto" onClick={() => setMenuOpen(false)}>Contacto</a></nav>
      <div className="header-actions"><button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menú">{menuOpen ? <X/> : <Menu/>}</button><button className="cart-button" onClick={() => setCartOpen(true)}><ShoppingBag size={17}/> <span>Mi pedido</span><b>{count}</b></button></div>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><i/> DISEÑO + TECNOLOGÍA</div><h1>Pequeñas ideas.<br/><em>Grandes objetos.</em></h1><p>Objetos impresos en 3D que combinan diseño, creatividad y funcionalidad. Elegí tus favoritos y encargalos a medida.</p><a className="primary" href="#catalogo">Explorar catálogo <ArrowRight size={17}/></a><div className="hero-foot"><Sparkles size={15}/> Cada pieza se produce especialmente para vos.</div></div>
        <div className="hero-art"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="hero-cube"><Box size={110} strokeWidth={.8}/></div><span className="float float-a">DISEÑO ORIGINAL</span><span className="float float-b">HECHO BAJO PEDIDO</span></div>
      </section>

      <section className="catalog" id="catalogo">
        <div className="section-top"><div><div className="eyebrow">NUESTRA SELECCIÓN</div><h2>Encontrá tu próximo <em>favorito.</em></h2><p>Diseños pensados para sumar algo especial a tu día.</p></div><label className="search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar productos..."/></label></div>
        <div className="filters">{categories.map(c => <button key={c} className={category === c ? "filter active" : "filter"} onClick={() => setCategory(c)}>{c}</button>)}</div>
        <div className="grid">{visible.map(p => <article className="card" key={p.id}><div className="product-image"><ProductVisual color={p.color}/>{p.tag && <span className="tag">{p.tag}</span>}<button className="quick-add" onClick={() => add(p.id)} aria-label={`Agregar ${p.name}`}><Plus size={19}/></button></div><div className="product-info"><div className="category">{p.category}</div><h3>{p.name}</h3><p>{p.description}</p><div className="product-bottom"><strong>{money(p.price)}</strong><button onClick={() => add(p.id)}>Agregar <Plus size={14}/></button></div></div></article>)}</div>
        {visible.length === 0 && <div className="empty">No encontramos productos con esa búsqueda.</div>}
      </section>

      <section className="about" id="taller"><div className="about-mark"><Box size={29}/></div><div><div className="eyebrow">DEL DISEÑO A TUS MANOS</div><h2>Hecho con detalle.<br/><em>Pensado para durar.</em></h2></div><p>Trabajamos cada pieza bajo pedido, cuidando el diseño y los detalles para que recibas un objeto especial, creado especialmente para vos.</p></section>
    </main>

    <footer id="contacto"><a className="brand" href="#"><span className="brand-icon"><Box size={18}/></span><span>CATÁLOGO<span className="brand-muted">3D</span><small>OBJETOS CON OTRA DIMENSIÓN</small></span></a><span>Diseñado para crear algo distinto. © {new Date().getFullYear()}</span><a href="https://instagram.com" aria-label="Instagram"><Instagram size={18}/></a></footer>

    {cartOpen && <div className="backdrop" onClick={() => setCartOpen(false)}><aside className="drawer" onClick={e => e.stopPropagation()}><div className="drawer-head"><div><div className="eyebrow">TU SELECCIÓN</div><h2>Mi pedido</h2></div><button className="close" onClick={() => setCartOpen(false)} aria-label="Cerrar"><X/></button></div>{count === 0 ? <div className="empty">Todavía no agregaste productos.</div> : <><div className="cart-lines">{products.filter(p => cart[p.id]).map(p => <div className="cart-line" key={p.id}><div className={`cart-thumb ${p.color}`}><Box/></div><div className="line-info"><strong>{p.name}</strong><span>{money(p.price)}</span><div className="quantity"><button onClick={() => change(p.id, -1)}><Minus size={13}/></button><span>{cart[p.id]}</span><button onClick={() => change(p.id, 1)}><Plus size={13}/></button></div></div><b>{money(p.price * cart[p.id])}</b></div>)}</div><div className="total"><span>Total estimado</span><strong>{money(total)}</strong></div><button className="primary checkout" onClick={checkout}>Compartir pedido por WhatsApp <ArrowRight size={17}/></button><p className="checkout-note">El pedido se coordina personalmente. No se realizan pagos en línea.</p></>}</aside></div>}
  </div>;
}