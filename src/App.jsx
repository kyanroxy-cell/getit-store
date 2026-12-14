import React, { useEffect, useMemo, useState } from "react";
import {
  Search, ShoppingBag, Menu, X, UserRound, ChevronDown, ArrowRight,
  ShieldCheck, Truck, Headphones, Star, Plus, Minus, Trash2, MessageCircle,
  Mail, Sparkles, Send, Package, CheckCircle2, LockKeyhole
} from "lucide-react";
import { products as demoProducts } from "./products";
import { supabase } from "./supabase";

const COUNTRIES = [
  { country: "Cameroon", code: "CM", currency: "XAF", symbol: "FCFA" },
  { country: "United States", code: "US", currency: "USD", symbol: "$" },
  { country: "United Kingdom", code: "GB", currency: "GBP", symbol: "£" },
  { country: "Nigeria", code: "NG", currency: "NGN", symbol: "₦" },
  { country: "Ghana", code: "GH", currency: "GHS", symbol: "GH₵" },
  { country: "France", code: "FR", currency: "EUR", symbol: "€" },
  { country: "Germany", code: "DE", currency: "EUR", symbol: "€" },
  { country: "Canada", code: "CA", currency: "CAD", symbol: "C$" },
  { country: "South Africa", code: "ZA", currency: "ZAR", symbol: "R" }
];
const METHODS = ["MTN MoMo", "Orange Money", "Bank transfer", "Eversend"];
const money = (amount, currency, rates) => {
  const converted = currency === "XAF" ? amount : amount * ((rates?.[currency] || 1) / (rates?.XAF || 1));
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency", currency, maximumFractionDigits: currency === "XAF" ? 0 : 2
    }).format(converted);
  } catch { return `${Math.round(converted).toLocaleString()} ${currency}`; }
};

function Logo() {
  return <a className="brand" href="#" aria-label="Getit home">
    <span className="brand-mark">G<span>›</span></span>
    <span className="brand-word">Get<span>it</span><small>Shop Smart. Live Better.</small></span>
  </a>;
}

export default function App() {
  const [items, setItems] = useState(demoProducts);
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [rates, setRates] = useState({ XAF: 1 });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [chat, setChat] = useState([{ role: "assistant", content: "Hi! I’m Getit Assist. I can help you find gadgets, compare products and understand delivery or payment options." }]);
  const [message, setMessage] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [payment, setPayment] = useState(METHODS[0]);
  const [orderNotice, setOrderNotice] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);

  useEffect(() => {
    fetch("https://ipapi.co/json/")
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const match = COUNTRIES.find(c => c.code === data?.country_code);
        if (match) setCountry(match);
      }).catch(() => {});
  }, []);

  useEffect(() => {
    fetch("https://open.er-api.com/v6/latest/XAF")
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.rates) setRates(data.rates); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.from("products").select("*").eq("is_active", true).then(({ data, error }) => {
      if (!error && data?.length) setItems(data.map(p => ({
        ...p, id: p.id, image: p.image_url || demoProducts[0].image,
        price: Number(p.price_xaf), oldPrice: p.compare_at_xaf ? Number(p.compare_at_xaf) : null
      })));
    });
  }, []);

  const categories = ["All", ...new Set(items.map(p => p.category))];
  const visible = useMemo(() => items.filter(p =>
    (category === "All" || p.category === category) &&
    `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(query.toLowerCase())
  ), [items, category, query]);
  const count = cart.reduce((n, p) => n + p.qty, 0);
  const subtotal = cart.reduce((n, p) => n + p.price * p.qty, 0);

  function addToCart(product) {
    setCart(old => {
      const found = old.find(p => p.id === product.id);
      return found ? old.map(p => p.id === product.id ? { ...p, qty: Math.min(p.qty + 1, product.stock) } : p)
        : [...old, { ...product, qty: 1 }];
    });
    setCartOpen(true);
  }
  function updateQty(id, delta) {
    setCart(old => old.map(p => p.id === id ? { ...p, qty: Math.max(1, Math.min(p.stock, p.qty + delta)) } : p));
  }
  async function authenticate(e) {
    e.preventDefault(); setAuthNotice("");
    if (!supabase) { setAuthNotice("Connect your Supabase project first using the setup guide."); return; }
    const result = authMode === "login"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    setAuthNotice(result.error ? result.error.message : authMode === "login" ? "Signed in successfully." : "Check your email to confirm your account.");
  }
  async function askAssistant(e) {
    e.preventDefault();
    const prompt = message.trim(); if (!prompt) return;
    setMessage("");
    const next = [...chat, { role: "user", content: prompt }];
    setChat(next);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-8) })
      });
      const data = await response.json();
      setChat([...next, { role: "assistant", content: data.reply || data.error || "I couldn't answer that just now. Please try again." }]);
    } catch {
      setChat([...next, { role: "assistant", content: "The AI service is not configured yet. You can still browse products or contact our team by WhatsApp." }]);
    }
  }
  async function placeOrder(e) {
    e.preventDefault(); setOrderNotice("");
    const form = new FormData(e.currentTarget);
    const customerEmail = String(form.get("customerEmail") || "").trim();
    const phone = String(form.get("phone") || "").trim();
    if (!customerEmail || !phone || !cart.length) return;
    if (supabase) {
      const { error } = await supabase.from("orders").insert({
        customer_email: customerEmail, customer_phone: phone,
        payment_method: payment, currency: country.currency,
        subtotal_xaf: subtotal, status: "pending",
        items: cart.map(p => ({ product_id: p.id, name: p.name, quantity: p.qty, unit_price_xaf: p.price }))
      });
      if (error) { setOrderNotice("Order could not be saved. Please try again or contact us."); return; }
    } else {
      setOrderNotice("Demo only: connect Supabase to save orders securely.");
      return;
    }
    setOrderNotice("Order request received. Our team will contact you with verified payment instructions.");
    setCart([]);
  }

  return <div className="app-shell">
    <div className="topline">A better way to shop for everyday tech <span>•</span> Support available</div>
    <header className="header">
      <div className="header-inner">
        <button className="icon-btn mobile-only" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu"><Menu /></button>
        <Logo />
        <nav className={mobileMenu ? "nav nav-open" : "nav"}>
          <a className="active" href="#home" onClick={() => setMobileMenu(false)}>Home</a>
          <a href="#products" onClick={() => setMobileMenu(false)}>Shop</a>
          <a href="#about" onClick={() => setMobileMenu(false)}>About</a>
          <a href="#contact" onClick={() => setMobileMenu(false)}>Contact</a>
        </nav>
        <div className="header-actions">
          <label className="country-select"><span>Ship to</span><select value={country.code} onChange={e => setCountry(COUNTRIES.find(c => c.code === e.target.value) || COUNTRIES[0])}>{COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.country} · {c.currency}</option>)}</select><ChevronDown size={13}/></label>
          <button className="icon-btn" onClick={() => setAuthOpen(true)} aria-label="Account"><UserRound /></button>
          <button className="cart-button" onClick={() => setCartOpen(true)}><ShoppingBag size={18}/><span>Bag</span><b>{count}</b></button>
        </div>
      </div>
    </header>

    <main>
      <section className="hero" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><span></span> TECH THAT FITS YOUR LIFE</div>
          <h1>Good tech.<br/><em>Better everyday.</em></h1>
          <p>Find the gadgets you rely on, with straightforward prices and a shopping experience that puts you first.</p>
          <div className="hero-actions"><a className="primary-btn" href="#products">Explore products <ArrowRight size={17}/></a><a className="text-link" href="#about">Why Getit?</a></div>
          <div className="hero-note"><ShieldCheck size={17}/> Clear pricing · Helpful support · Secure checkout</div>
        </div>
        <div className="hero-art">
          <div className="orange-disc"></div>
          <img src="https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1200&q=85" alt="A selection of modern consumer electronics"/>
          <div className="floating-card"><span>GET MORE FROM</span><strong>YOUR TECH.</strong><i>Getit picks</i></div>
          <div className="art-caption">Thoughtful tech for everyday life.</div>
        </div>
      </section>

      <section className="benefits" id="about">
        <div><ShieldCheck/><span><b>Secure shopping</b><small>Protected accounts and orders</small></span></div>
        <div><Truck/><span><b>Delivery options</b><small>Choose a convenient method</small></span></div>
        <div><Headphones/><span><b>Real support</b><small>Talk to our team when needed</small></span></div>
        <div><Package/><span><b>Useful products</b><small>Everyday gadgets and accessories</small></span></div>
      </section>

      <section className="shop-section" id="products">
        <div className="section-heading">
          <div><div className="eyebrow">THE GETIT SELECTION</div><h2>Find your next <em>favourite.</em></h2><p>Useful tech, selected for everyday life.</p></div>
          <div className="search-box"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search gadgets, brands..." aria-label="Search products"/></div>
        </div>
        <div className="category-row">{categories.map(c => <button key={c} className={category === c ? "category active-category" : "category"} onClick={() => setCategory(c)}>{c}</button>)}</div>
        <div className="product-grid">{visible.map(p => <article className="product-card" key={p.id}>
          <div className="product-image"><img src={p.image} alt={p.name} loading="lazy"/><span className="stock-tag">{p.stock > 0 ? "In stock" : "Out of stock"}</span></div>
          <div className="product-info"><div className="product-meta"><span>{p.brand}</span><span><Star size={13} fill="currentColor"/> {p.rating}</span></div><h3>{p.name}</h3><p>{p.description}</p><div className="product-bottom"><div><strong>{money(p.price, country.currency, rates)}</strong>{p.oldPrice && <del>{money(p.oldPrice, country.currency, rates)}</del>}</div><button disabled={!p.stock} onClick={() => addToCart(p)} aria-label={`Add ${p.name} to bag`}><Plus size={18}/></button></div></div>
        </article>)}</div>
        {!visible.length && <div className="empty-state">No products match that search. Try another name or category.</div>}
        <p className="sample-note">Prices shown are sample catalogue prices for demonstration and must be confirmed before launch. Currency conversions are estimates.</p>
      </section>

      <section className="assist-banner">
        <div className="assist-icon"><Sparkles/></div><div><span>NEED A HAND?</span><h2>Not sure what to choose?</h2><p>Ask Getit Assist for help comparing products and finding the right fit.</p></div>
        <button className="dark-btn" onClick={() => setAssistantOpen(true)}>Chat with Getit Assist <ArrowRight size={16}/></button>
      </section>
    </main>

    <footer id="contact">
      <div className="footer-main"><div><Logo/><p>Shop Smart. Live Better.<br/>Everyday technology, made easier.</p></div>
        <div><h4>Explore</h4><a href="#products">Shop products</a><a href="#about">About Getit</a><a href="#contact">Contact</a></div>
        <div><h4>Get in touch</h4><a href="mailto:kaquenwohmaccaulley@gmail.com"><Mail size={15}/> kaquenwohmaccaulley@gmail.com</a><a href="https://wa.me/237653607144" target="_blank" rel="noreferrer"><MessageCircle size={15}/> +237 653 607 144</a></div>
        <div><h4>Payments accepted</h4><p>MTN MoMo · Orange Money<br/>Bank transfer · Eversend</p><small>Payment instructions are confirmed by our team.</small></div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Getit. All rights reserved.</span><span><LockKeyhole size={13}/> Secure account access</span></div>
    </footer>

    {cartOpen && <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setCartOpen(false)}><aside className="drawer">
      <div className="drawer-head"><div><span className="eyebrow">YOUR SELECTION</span><h2>Your bag ({count})</h2></div><button className="icon-btn" onClick={() => setCartOpen(false)}><X/></button></div>
      {!cart.length ? <div className="empty-state">Your bag is empty. Explore the catalogue to find something useful.</div> : <>
        <div className="cart-lines">{cart.map(p => <div className="cart-line" key={p.id}><img src={p.image} alt=""/><div className="cart-line-info"><b>{p.name}</b><strong>{money(p.price * p.qty, country.currency, rates)}</strong><div className="qty-control"><button onClick={() => updateQty(p.id, -1)}><Minus size={13}/></button><span>{p.qty}</span><button onClick={() => updateQty(p.id, 1)}><Plus size={13}/></button><button className="remove" onClick={() => setCart(c => c.filter(x => x.id !== p.id))}><Trash2 size={14}/></button></div></div></div>)}</div>
        <div className="cart-total"><span>Estimated subtotal</span><b>{money(subtotal, country.currency, rates)}</b></div><button className="primary-btn full" onClick={() => {setCartOpen(false);setCheckoutOpen(true)}}>Continue to checkout <ArrowRight size={16}/></button>
      </>}
    </aside></div>}

    {checkoutOpen && <div className="overlay"><section className="modal checkout-modal"><div className="modal-head"><div><span className="eyebrow">SECURE ORDER REQUEST</span><h2>Checkout</h2></div><button className="icon-btn" onClick={() => setCheckoutOpen(false)}><X/></button></div>
      <form onSubmit={placeOrder} className="form-stack"><label>Email address<input name="customerEmail" type="email" required placeholder="you@example.com"/></label><label>Phone / WhatsApp number<input name="phone" required placeholder="+237 ..."/></label><label>Payment method<select value={payment} onChange={e => setPayment(e.target.value)}>{METHODS.map(m => <option key={m}>{m}</option>)}</select></label>
      <div className="payment-explain"><ShieldCheck size={18}/><span>Choose a method. Getit will confirm the official payment details with you before you send money. Never pay an unverified personal number.</span></div>
      <div className="cart-total"><span>Estimated total · {country.currency}</span><b>{money(subtotal, country.currency, rates)}</b></div>
      {orderNotice && <p className="notice">{orderNotice}</p>}<button className="primary-btn full" type="submit">Send order request <ArrowRight size={16}/></button></form>
    </section></div>}

    {authOpen && <div className="overlay"><section className="modal"><div className="modal-head"><div><span className="eyebrow">YOUR GETIT ACCOUNT</span><h2>{authMode === "login" ? "Welcome back." : "Create an account."}</h2></div><button className="icon-btn" onClick={() => setAuthOpen(false)}><X/></button></div>
      <form onSubmit={authenticate} className="form-stack"><label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="10" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 10 characters"/></label>
      {authNotice && <p className="notice">{authNotice}</p>}<button className="primary-btn full">{authMode === "login" ? "Sign in" : "Create account"} <ArrowRight size={16}/></button></form>
      <p className="switch-auth">{authMode === "login" ? "New to Getit?" : "Already have an account?"} <button onClick={() => {setAuthMode(authMode === "login" ? "signup" : "login");setAuthNotice("")}}>{authMode === "login" ? "Create an account" : "Sign in"}</button></p>
      <small className="muted">Account verification and database security must be enabled in Supabase before launch.</small>
    </section></div>}

    {assistantOpen && <div className="chat-panel"><div className="chat-head"><div className="chat-avatar"><Sparkles size={18}/></div><div><b>Getit Assist</b><small>Product help · AI assistant</small></div><button className="icon-btn" onClick={() => setAssistantOpen(false)}><X/></button></div>
      <div className="chat-messages">{chat.map((m,i) => <div key={i} className={`chat-bubble ${m.role}`}>{m.content}</div>)}</div>
      <form className="chat-form" onSubmit={askAssistant}><input value={message} onChange={e => setMessage(e.target.value)} placeholder="Ask about a product..." aria-label="Message Getit Assist"/><button aria-label="Send"><Send size={17}/></button></form>
      <small className="chat-disclaimer">AI answers can be mistaken. Confirm stock, prices and payment details with Getit.</small>
    </div>}
    <button className="assistant-fab" onClick={() => setAssistantOpen(!assistantOpen)} aria-label="Open Getit Assist"><Sparkles size={20}/></button>
  </div>;
}
