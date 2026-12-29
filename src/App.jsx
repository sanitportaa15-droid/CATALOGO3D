import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Box, Instagram, Menu, Minus, Plus, Search, ShoppingBag, Sparkles, X, LoaderCircle, MessageCircle, ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

const money = n => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(n || 0));
const fallbackColors = ["sand", "lilac", "sage", "clay"];
const workImages = value => { let images=value; if(typeof images==="string"){try{images=JSON.parse(images)}catch{return images.trim()?[images]:[]}} if(!Array.isArray(images)) images=images?[images]:[]; return images.map(item=>typeof item==="string"?item:item?.url||item?.publicUrl||item?.public_url||item?.src||item?.path||"").filter(Boolean); };
const productImages = p => [p?.image_urls,p?.images,p?.image_url,p?.image].map(workImages).find(list=>list.length>0)||[];
const productVariants = value => {if(typeof value==="string"){try{value=JSON.parse(value)}catch{return []}} return Array.isArray(value)?value.filter(v=>v&&String(v.name||"").trim()):[];};

function ProductVisual({ color, images = [], name, onImageClick }) {
  const [activeIndex, setActiveIndex] = useState(0);
  useEffect(() => {
    if (images.length < 2) { setActiveIndex(0); return; }
    const timer = window.setInterval(() => setActiveIndex(index => (index + 1) % images.length), 3000);
    return () => window.clearInterval(timer);
  }, [images.length]);
  return images.length
    ? <div className="product-visual">
        <button type="button" className="catalog-image-open" onClick={() => onImageClick(activeIndex)} aria-label={`Ver imagen ${activeIndex + 1} de ${images.length} de ${name} en grande`}>
          <img src={images[activeIndex]} alt={`${name} · foto ${activeIndex + 1}`} />
        </button>
        {images.length > 1 && <div className="product-image-dots" aria-label={`Imagen ${activeIndex + 1} de ${images.length}`}>{images.map((_,i)=><span key={i} className={i===activeIndex?"active":""}/>)}</div>}
      </div>
    : <div className={`product-visual ${color || "sand"}`}><div className="visual-object"><Box size={54} strokeWidth={1}/></div><span>IMPRESIÓN 3D</span></div>;
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customWorks, setCustomWorks] = useState([]);
  const worksTrackRef = useRef(null);
  const scrollWorks = direction => worksTrackRef.current?.scrollBy({left: direction * Math.max(280, worksTrackRef.current.clientWidth * 0.8), behavior: "smooth"});
  const [cart, setCart] = useState({});
  const [selectedVariants, setSelectedVariants] = useState({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [expandedCategories, setExpandedCategories] = useState({});
  const [cartOpen, setCartOpen] = useState(false);
  const [cartNotice, setCartNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [productImagePreview, setProductImagePreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sending, setSending] = useState(false);
  const [customer, setCustomer] = useState({name:"", phone:"", email:"", notes:""});

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      if (!isSupabaseConfigured) {
        setLoadError("Falta configurar las variables de conexión de Supabase en el entorno de publicación.");
        setLoading(false);
        return;
      }
      const [productResult, categoryResult, worksResult] = await Promise.all([
        supabase.from("products").select("*,categories(name,parent_id)").eq("is_active", true).order("created_at", {ascending:false}),
        supabase.from("categories").select("id,name,parent_id").eq("is_active", true).order("sort_order"),
        supabase.from("custom_works").select("id,title,description,image_urls,created_at").eq("is_active", true).order("created_at", {ascending:false})
      ]);
      if (!active) return;
      if (productResult.error) setLoadError("No pudimos cargar el catálogo: " + productResult.error.message);
      else {
        setProducts((productResult.data || []).map((p,i) => ({
          id:p.id, name:p.name, description:p.description || "", price:Number(p.sale_price || 0), variants:productVariants(p.variants),
          category:p.categories?.parent_id ? `${(categoryResult.data||[]).find(c=>c.id===p.categories.parent_id)?.name||"Otros"} / ${p.categories.name}` : (p.categories?.name || "Otros"), images:productImages(p), image:productImages(p)[0] || "",
          color:fallbackColors[i % fallbackColors.length], tag:p.is_featured ? "Destacado" : ""
        })));
      }
      if (categoryResult.error) console.error("Error cargando categorías:", categoryResult.error.message);
      else setCategories(categoryResult.data || []);
      if (worksResult.error) console.error("Error cargando trabajos por pedido:", worksResult.error.message);
      else setCustomWorks(worksResult.data || []);
      setLoading(false);
    }
    loadCatalog();
    return () => { active = false; };
  }, []);

  const visible = products.filter(p =>
    (category === "Todos" || p.category === category || (category !== "Todos" && p.category.startsWith(category + " / "))) &&
    (p.name.toLowerCase().includes(query.toLowerCase()) || p.description.toLowerCase().includes(query.toLowerCase()))
  );
  const count = Object.values(cart).reduce((a,b) => a+b, 0);
  const selected = Object.entries(cart).filter(([,qty])=>qty>0).map(([cartKey,quantity])=>{const split=cartKey.indexOf("::");const productId=split<0?cartKey:cartKey.slice(0,split);const variantId=split<0?null:cartKey.slice(split+2);const product=products.find(p=>p.id===productId);if(!product)return null;const variant=(product.variants||[]).find(v=>v.id===variantId)||null;return {...product,cartKey,quantity,selectedVariant:variant,price:variant?Number(variant.price):product.price};}).filter(Boolean);
  const total = useMemo(() => selected.reduce((sum,p) => sum + p.price * p.quantity, 0), [selected]);
  const cartQuantityFor = (id,variantId) => Number(cart[`${id}::${variantId||""}`]||0);
  const add = id => {const product=products.find(p=>p.id===id);const variant=(product?.variants||[]).find(v=>v.id===selectedVariants[id])||(product?.variants||[])[0]||null;const cartKey=`${id}::${variant?.id||""}`;setCart(old => ({...old, [cartKey]:(old[cartKey] || 0)+1}));setCartNotice(`${product?.name||"Producto"}${variant?` · ${variant.name}`:""} agregado al pedido`);window.clearTimeout(window.__catalogCartToast);window.__catalogCartToast=window.setTimeout(()=>setCartNotice(""),2600);};
  const change = (cartKey, delta) => setCart(old => { const next = {...old,[cartKey]:Math.max(0,(old[cartKey]||0)+delta)};if(!next[cartKey])delete next[cartKey];return next; });
  const setCustomerField = (field, value) => setCustomer(old => ({...old,[field]:value}));

  async function checkout() {
    if (!customer.name.trim()) { alert("Ingresá tu nombre para registrar el pedido."); return; }
    if (!selected.length) return;
    setSending(true);
    const { data: orderId, error } = await supabase.rpc("create_public_order", {
      p_customer_name: customer.name.trim(),
      p_customer_phone: customer.phone.trim() || null,
      p_customer_email: customer.email.trim() || null,
      p_notes: customer.notes.trim() || null,
      p_items: selected.map(p => ({product_id:p.id, variant_id:p.selectedVariant?.id||null, quantity:p.quantity}))
    });
    setSending(false);
    if (error) { alert("No pudimos registrar tu pedido: " + error.message); return; }
    const lines = selected.map(p => `• ${p.name}${p.selectedVariant?` (${p.selectedVariant.name})`:""} x${p.quantity} — ${money(p.price*p.quantity)}`);
    const message = encodeURIComponent(`¡Hola! Soy ${customer.name}. Acabo de generar el pedido #${String(orderId).slice(0,8)}.\n\n${lines.join("\n")}\n\nTotal estimado: ${money(total)}\nTeléfono: ${customer.phone || "No informado"}\nNotas: ${customer.notes || "Sin notas"}\n\nQuedo atento/a a la confirmación. ¡Gracias!`);
    const whatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER;
    const url = whatsappNumber ? `https://wa.me/${whatsappNumber.replace(/\D/g,"")}?text=${message}` : `https://wa.me/?text=${message}`;
    setCart({});
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return <div className="shell">
    <div className="announcement">OBJETOS DE DISEÑO · PRODUCCIÓN A PEDIDO · ENVÍOS A TODO EL PAÍS</div>
    <header className="header">
      <a className="brand" href="#"><span className="brand-icon"><Box size={20}/></span><span>CATÁLOGO<span className="brand-muted">3D</span><small>DISEÑO PARA TODOS LOS DÍAS</small></span></a>
      <nav className={menuOpen ? "nav open" : "nav"}><a href="#catalogo" onClick={() => setMenuOpen(false)}>Catálogo</a><a href="#trabajos" onClick={() => setMenuOpen(false)}>Trabajos a pedido</a><a href="#taller" onClick={() => setMenuOpen(false)}>El taller</a><a href="#contacto" onClick={() => setMenuOpen(false)}>Contacto</a></nav>
      <div className="header-actions"><button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menú">{menuOpen ? <X/> : <Menu/>}</button><button className="cart-button" onClick={() => setCartOpen(true)}><ShoppingBag size={17}/> <span>Bolsa</span><b>{count}</b></button></div>
    </header>
    <main>
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><i/> OBJETOS · DISEÑO · IMPRESIÓN 3D</div><h1>Diseño que se<br/><em>vuelve objeto.</em></h1><p>Una selección de piezas funcionales y originales para tu casa, tu espacio y tu día a día. Encontrá algo distinto.</p><div className="hero-actions"><a className="primary" href="#catalogo">Comprar productos <ArrowRight size={17}/></a><a className="hero-secondary" href="#trabajos">Ver trabajos a medida</a></div></div></section>
      <section className="catalog" id="catalogo"><div className="section-top"><div><div className="eyebrow">LA TIENDA</div><h2>Objetos para <em>elegir.</em></h2><p>Diseño funcional, detalles cuidados y piezas hechas a pedido.</p></div><label className="search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar productos..."/></label></div>
        <div className="catalog-layout"><aside className="category-sidebar" aria-label="Categorías de productos"><div className="category-sidebar-title">CATEGORÍAS</div><button className={category === "Todos" ? "category-link active" : "category-link"} onClick={() => setCategory("Todos")}>Todos los objetos</button>{categories.filter(c=>!c.parent_id).map(parent=>{const children=categories.filter(c=>c.parent_id===parent.id);const expanded=!!expandedCategories[parent.id];return <div className="category-group" key={parent.id}><div className="category-parent-row"><button className={category===parent.name || category.startsWith(parent.name+" / ") ? "category-link active" : "category-link"} onClick={()=>setCategory(parent.name)}>{parent.name}</button>{children.length>0&&<button className="category-expand" aria-label={`${expanded?"Cerrar":"Abrir"} ${parent.name}`} aria-expanded={expanded} onClick={()=>setExpandedCategories(old=>({...old,[parent.id]:!old[parent.id]}))}><ChevronDown size={15}/></button>}</div>{expanded&&children.length>0&&<div className="category-children">{children.map(child=><button key={child.id} className={category===`${parent.name} / ${child.name}`?"subcategory-link active": "subcategory-link"} onClick={()=>setCategory(`${parent.name} / ${child.name}`)}>{child.name}</button>)}</div>}</div>})}</aside><div className="catalog-products">{loading ? <div className="empty"><LoaderCircle className="spin" size={22}/> Cargando productos...</div> : loadError ? <div className="empty">{loadError}</div> : <><div className="grid">{visible.map(p => <article className="card" key={p.id}><div className="product-image"><ProductVisual color={p.color} images={p.images?.length?p.images:(p.image?[p.image]:[])} name={p.name} onImageClick={(index) => setProductImagePreview({images:p.images?.length?p.images:[p.image],index,name:p.name})}/>{p.tag && <span className="tag">{p.tag}</span>}</div><div className="product-info"><div className="category">{p.category}</div><h3>{p.name}</h3><p>{p.description}</p>{p.variants?.length>0&&<div className="product-variant-select"><label htmlFor={`variant-${p.id}`}>Tamaño</label><select id={`variant-${p.id}`} value={selectedVariants[p.id]||p.variants[0].id} onChange={e=>setSelectedVariants(old=>({...old,[p.id]:e.target.value}))}>{p.variants.map(v=><option key={v.id} value={v.id}>{v.name} · {money(v.price)}</option>)}</select></div>}<div className="product-bottom"><strong>{money((p.variants?.length?(p.variants.find(v=>v.id===(selectedVariants[p.id]||p.variants[0].id))||p.variants[0]).price:p.price))}</strong><div className="product-quantity" aria-label={`Cantidad de ${p.name}`}><button type="button" onClick={() => change(`${p.id}::${(p.variants?.find(v=>v.id===(selectedVariants[p.id]||p.variants[0].id))||p.variants[0]).id}`,-1)} disabled={!cartQuantityFor(p.id,(p.variants?.find(v=>v.id===(selectedVariants[p.id]||p.variants[0].id))||p.variants[0])?.id)} aria-label={`Quitar una unidad de ${p.name}`}><Minus size={14}/></button><span>{cartQuantityFor(p.id,(p.variants?.find(v=>v.id===(selectedVariants[p.id]||p.variants[0].id))||p.variants[0])?.id)}</span><button type="button" onClick={() => add(p.id)} aria-label={`Agregar una unidad de ${p.name}`}><Plus size={14}/></button></div></div></div></article>)}</div>{visible.length === 0 && <div className="empty">Todavía no hay productos publicados. Cuando cargues productos activos desde el panel de administración, aparecerán acá.</div>}</>}</div></div>

      </section>
      <section className="custom-works" id="trabajos"><div className="custom-works-heading"><div><div className="eyebrow">PROYECTOS ESPECIALES</div><h2>Hecho especialmente <em>para vos.</em></h2><p className="custom-works-intro">Algunas ideas que convertimos en piezas únicas. ¿Tenés un proyecto en mente? Lo hacemos realidad.</p></div>{customWorks.length>1&&<div className="custom-works-arrows"><button type="button" aria-label="Ver trabajos anteriores" onClick={()=>scrollWorks(-1)}><ChevronLeft/></button><button type="button" aria-label="Ver más trabajos" onClick={()=>scrollWorks(1)}><ChevronRight/></button></div>}</div>{customWorks.length ? <div className="custom-works-track" ref={worksTrackRef}>{customWorks.map(work=>{const images=workImages(work.image_urls);return <article className="custom-work-card" key={work.id}>{images.length>0&&<div className="custom-work-gallery">{images.map((url,i)=><img key={`${work.id}-${i}`} src={url} alt={`${work.title} · foto ${i+1}`} loading="lazy" onError={e=>{e.currentTarget.style.display="none"}}/>)}</div>}<div><h3>{work.title}</h3>{work.description&&<p>{work.description}</p>}</div></article>})}</div> : <div className="custom-works-empty">Próximamente vas a encontrar acá nuestros trabajos personalizados.</div>}</section>
      <section className="about" id="taller"><div className="about-mark"><Box size={29}/></div><div><div className="eyebrow">NUESTRO TALLER</div><h2>Diseño cuidado.<br/><em>Hecho en 3D.</em></h2></div><p>Trabajamos cada pieza bajo pedido, cuidando el diseño y los detalles para que recibas un objeto especial, creado especialmente para vos.</p></section>
    </main>
    <section className="whatsapp-contact" id="contacto"><div><div className="eyebrow">¿TENÉS UNA IDEA?</div><h2>Consultas y <em>presupuestos.</em></h2><p>Contanos qué necesitás y te ayudamos a hacerlo realidad.</p></div><a className="whatsapp-contact-link" href={`https://wa.me/${(import.meta.env.VITE_WHATSAPP_NUMBER || "5493562411426").replace(/\D/g,"")}`} target="_blank" rel="noreferrer"><MessageCircle size={25}/><span><strong>Consultanos por WhatsApp</strong><small>+54 9 3562 41-1426</small></span><ArrowRight size={18}/></a></section><footer><a className="brand" href="#"><span className="brand-icon"><Box size={18}/></span><span>CATÁLOGO<span className="brand-muted">3D</span><small>OBJETOS CON OTRA DIMENSIÓN</small></span></a><span>Diseñado para crear algo distinto. © {new Date().getFullYear()}</span><a href="https://instagram.com" aria-label="Instagram"><Instagram size={18}/></a></footer>
    {productImagePreview && <div className="catalog-image-lightbox" role="dialog" aria-modal="true" aria-label={`Imágenes de ${productImagePreview.name}`} onClick={() => setProductImagePreview(null)}>
      <button type="button" className="catalog-image-lightbox-close" onClick={() => setProductImagePreview(null)} aria-label="Cerrar imagen"><X size={23}/></button>
      {productImagePreview.images.length > 1 && <button type="button" className="catalog-lightbox-nav previous" onClick={e=>{e.stopPropagation();setProductImagePreview(old=>({...old,index:(old.index-1+old.images.length)%old.images.length}))}} aria-label="Ver imagen anterior"><ChevronLeft size={28}/></button>}
      <img src={productImagePreview.images[productImagePreview.index]} alt={`${productImagePreview.name} · foto ${productImagePreview.index+1}`} onClick={e => e.stopPropagation()}/>
      <span>{productImagePreview.name}{productImagePreview.images.length>1? ` · ${productImagePreview.index+1} de ${productImagePreview.images.length}` : ""}</span>
      {productImagePreview.images.length > 1 && <button type="button" className="catalog-lightbox-nav next" onClick={e=>{e.stopPropagation();setProductImagePreview(old=>({...old,index:(old.index+1)%old.images.length}))}} aria-label="Ver imagen siguiente"><ChevronRight size={28}/></button>}
    </div>}
    {cartNotice && <div className="cart-toast" role="status" aria-live="polite"><span className="toast-check">✓</span><span>{cartNotice}</span><button onClick={()=>{setCartOpen(true);setCartNotice("");}}>Ver pedido</button><button className="toast-close" aria-label="Cerrar aviso" onClick={()=>setCartNotice("")}><X size={15}/></button></div>}
    {count>0 && !cartOpen && <button className="floating-cart" onClick={()=>setCartOpen(true)}><ShoppingBag size={18}/><span>Ver pedido</span><b>{count}</b><strong>{money(total)}</strong></button>}
    {cartOpen && <div className="backdrop" onClick={() => setCartOpen(false)}><aside className="drawer" onClick={e => e.stopPropagation()}><div className="drawer-head"><div><div className="eyebrow">TU SELECCIÓN</div><h2>Mi pedido</h2></div><button className="close" onClick={() => setCartOpen(false)} aria-label="Cerrar"><X/></button></div>
      {count === 0 ? <div className="empty">Todavía no agregaste productos.</div> : <><div className="cart-lines">{selected.map(p => <div className="cart-line" key={p.cartKey}><div className={`cart-thumb ${p.color}`}>{p.image ? <img src={p.image} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/> : <Box/>}</div><div className="line-info"><strong>{p.name}{p.selectedVariant?` · ${p.selectedVariant.name}`:""}</strong><span>{money(p.price)}</span><div className="quantity"><button onClick={() => change(p.cartKey,-1)}><Minus size={13}/></button><span>{p.quantity}</span><button onClick={() => change(p.cartKey,1)}><Plus size={13}/></button></div></div><b>{money(p.price*p.quantity)}</b></div>)}</div>
      <div className="customer-fields"><input value={customer.name} onChange={e=>setCustomerField("name",e.target.value)} placeholder="Tu nombre (obligatorio)"/><input value={customer.phone} onChange={e=>setCustomerField("phone",e.target.value)} placeholder="Teléfono (opcional)"/><input value={customer.email} onChange={e=>setCustomerField("email",e.target.value)} placeholder="Email (opcional)"/><textarea value={customer.notes} onChange={e=>setCustomerField("notes",e.target.value)} placeholder="Aclaraciones del pedido (opcional)" rows="2"/></div>
      <div className="total"><span>Total estimado</span><strong>{money(total)}</strong></div><button className="primary checkout" onClick={checkout} disabled={sending}>{sending ? "Registrando pedido..." : "Registrar y compartir por WhatsApp"} <ArrowRight size={17}/></button><p className="checkout-note">Primero registramos tu pedido. Después coordinamos por WhatsApp. No se realizan pagos en línea.</p></>}
    </aside></div>}
  </div>;
}