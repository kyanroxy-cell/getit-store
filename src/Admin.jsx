import React, { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { ShieldCheck, LogOut, Plus, RefreshCw, Package, ShoppingBag } from "lucide-react";
import "./admin.css";

const blank = { name:"", brand:"", category:"Phones", description:"", image_url:"", price_xaf:"", stock:"0", rating:"4.5" };

export default function Admin() {
  const [session, setSession] = useState(null);
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState("products");

  async function verify(userSession) {
    setSession(userSession);
    if (!userSession?.user) { setAuthorized(false); setChecking(false); return; }
    const { data, error } = await supabase.from("profiles").select("role").eq("id", userSession.user.id).single();
    setAuthorized(!error && data?.role === "admin");
    setChecking(false);
    if (!error && data?.role === "admin") await loadData();
  }
  async function loadData() {
    const [p, o] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending:false }),
      supabase.from("orders").select("*").order("created_at", { ascending:false }).limit(100)
    ]);
    if (!p.error) setProducts(p.data || []);
    if (!o.error) setOrders(o.data || []);
  }
  useEffect(() => {
    if (!supabase) { setNotice("Add your Supabase URL and anon key to the environment file."); setChecking(false); return; }
    supabase.auth.getSession().then(({data}) => verify(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => verify(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function signIn(e) {
    e.preventDefault(); setNotice("");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setNotice("Sign-in failed. Check your email and password."); return; }
    await verify(data.session);
  }
  async function saveProduct(e) {
    e.preventDefault(); setNotice("");
    const payload = {
      name: form.name.trim(), brand: form.brand.trim(), category: form.category,
      description: form.description.trim(), image_url: form.image_url.trim(),
      price_xaf: Number(form.price_xaf), stock: Number(form.stock), rating: Number(form.rating),
      is_active: true
    };
    if (!payload.name || !Number.isFinite(payload.price_xaf) || payload.price_xaf < 0 || payload.stock < 0) {
      setNotice("Enter a product name, valid price and stock quantity."); return;
    }
    const result = editing
      ? await supabase.from("products").update(payload).eq("id", editing)
      : await supabase.from("products").insert(payload);
    if (result.error) { setNotice("Could not save product. Check the fields and administrator permissions."); return; }
    setForm(blank); setEditing(null); setNotice("Product saved."); await loadData();
  }
  function editProduct(p) {
    setEditing(p.id);
    setForm({ name:p.name || "", brand:p.brand || "", category:p.category || "Phones",
      description:p.description || "", image_url:p.image_url || "", price_xaf:String(p.price_xaf),
      stock:String(p.stock), rating:String(p.rating || 0) });
    window.scrollTo({top:0,behavior:"smooth"});
  }
  async function removeProduct(id) {
    if (!window.confirm("Remove this product from the public catalogue?")) return;
    const { error } = await supabase.from("products").update({is_active:false}).eq("id", id);
    setNotice(error ? "Could not remove product." : "Product hidden from the store.");
    await loadData();
  }
  async function updateOrder(id, status) {
    const { error } = await supabase.from("orders").update({status}).eq("id", id);
    setNotice(error ? "Could not update order." : "Order updated.");
    await loadData();
  }
  async function signOut() { await supabase.auth.signOut(); setAuthorized(false); setSession(null); }

  if (checking) return <div className="admin-page"><p>Checking administrator access…</p></div>;
  if (!authorized) return <div className="admin-page"><div className="admin-login">
    <a href="/" className="admin-brand">Get<span>it</span> <small>CONTROL CENTRE</small></a>
    <ShieldCheck size={30}/><h1>Administrator sign in</h1>
    <p>This area is restricted to approved Getit administrators.</p>
    <form onSubmit={signIn}>
      <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {notice && <div className="admin-notice">{notice}</div>}
      <button className="admin-primary">Sign in securely</button>
    </form><a href="/" className="back-link">← Return to Getit store</a>
  </div></div>;

  return <div className="admin-page">
    <header className="admin-top"><a href="/" className="admin-brand">Get<span>it</span> <small>CONTROL CENTRE</small></a><div><span>{session?.user?.email}</span><button onClick={signOut}><LogOut size={15}/> Sign out</button></div></header>
    <main className="admin-main">
      <div className="admin-title"><div><span className="admin-kicker">GETIT MANAGEMENT</span><h1>Control centre</h1><p>Manage catalogue, stock and customer order requests.</p></div><button className="admin-refresh" onClick={loadData}><RefreshCw size={15}/> Refresh</button></div>
      <div className="admin-stats"><div><Package/><span>Products</span><b>{products.filter(p=>p.is_active).length}</b></div><div><ShoppingBag/><span>Order requests</span><b>{orders.length}</b></div><div><ShieldCheck/><span>Pending</span><b>{orders.filter(o=>o.status==="pending").length}</b></div></div>
      <div className="admin-tabs"><button className={tab==="products"?"selected":""} onClick={()=>setTab("products")}>Products & stock</button><button className={tab==="orders"?"selected":""} onClick={()=>setTab("orders")}>Orders</button></div>
      {notice && <div className="admin-notice">{notice}</div>}
      {tab==="products" ? <div className="admin-columns">
        <section className="admin-panel"><h2>{editing ? "Edit product" : "Add a product"}</h2><form className="admin-product-form" onSubmit={saveProduct}>
          <label>Product name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
          <div className="admin-two"><label>Brand<input value={form.brand} onChange={e=>setForm({...form,brand:e.target.value})}/></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{["Phones","Laptops","Audio","Accessories","Wearables","Gaming","Other"].map(x=><option>{x}</option>)}</select></label></div>
          <div className="admin-two"><label>Price (XAF)<input type="number" min="0" required value={form.price_xaf} onChange={e=>setForm({...form,price_xaf:e.target.value})}/></label><label>Stock quantity<input type="number" min="0" required value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></label></div>
          <label>Product image URL<input type="url" value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="https://…"/></label>
          <label>Description<textarea rows="3" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
          <div className="admin-form-actions"><button className="admin-primary">{editing?"Save changes":"Add product"}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setForm(blank)}}>Cancel</button>}</div>
        </form></section>
        <section className="admin-panel"><h2>Product catalogue</h2><div className="admin-product-list">{products.map(p=><div className="admin-product-row" key={p.id}><div><b>{p.name}</b><small>{Number(p.price_xaf).toLocaleString()} XAF · {p.stock} in stock · {p.is_active?"Visible":"Hidden"}</small></div><div><button onClick={()=>editProduct(p)}>Edit</button><button className="danger" onClick={()=>removeProduct(p.id)}>Hide</button></div></div>)}</div></section>
      </div> : <section className="admin-panel"><h2>Customer order requests</h2><div className="admin-orders">{orders.map(o=><article key={o.id}><div><b>{o.customer_email}</b><small>{o.customer_phone} · {o.payment_method} · {new Date(o.created_at).toLocaleString()}</small><small>Estimated subtotal: {Number(o.subtotal_xaf).toLocaleString()} XAF</small></div><select value={o.status} onChange={e=>updateOrder(o.id,e.target.value)}>{["pending","confirmed","paid","processing","completed","cancelled"].map(s=><option>{s}</option>)}</select></article>)}</div></section>}
      <p className="admin-footnote">Payment status must only be changed after checking the official merchant transaction record. A customer screenshot alone is not payment verification.</p>
    </main>
  </div>;
}
