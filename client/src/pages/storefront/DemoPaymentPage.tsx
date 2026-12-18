import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiClient } from '../../services/api.client.js';
import { useCart } from '../../context/CartContext.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { PENDING_ORDER_STORAGE_KEY } from '../../utils/storeOrders.js';
type Order = { orderId: string; orderNumber: string; email: string; total: number };
type Outcome = 'success' | 'failed' | 'cancelled';
export const DemoPaymentPage: React.FC = () => {
 const loc=useLocation(), nav=useNavigate(), {clearCart}=useCart();
 let order=(loc.state as Order|null);
 if (!order?.orderId) { try { order=JSON.parse(localStorage.getItem(PENDING_ORDER_STORAGE_KEY)||'null'); } catch { order=null; } }
 const [busy,setBusy]=useState<Outcome|null>(null), [result,setResult]=useState<{outcome:Outcome;message:string}|null>(null), [error,setError]=useState('');
 const pay=async(outcome:Outcome)=>{ if(!order||busy)return; setBusy(outcome);setError('');setResult(null);try{
  const r=await apiClient.post(`/api/orders/${encodeURIComponent(order.orderId)}/demo-payment`,{email:order.email,outcome});
  const d=r.data?.data;if(d?.outcome!==outcome)throw new Error('Payment result could not be confirmed.');setResult({outcome,message:d.message||'Payment attempt recorded.'});
  if(outcome==='success'){clearCart();try { localStorage.removeItem(PENDING_ORDER_STORAGE_KEY); } catch { /* Server payment succeeded; storage cleanup must not report a false failure. */ }}
 }catch(e:any){setError(e?.response?.data?.error||e?.message||'Unable to process demo payment.');}finally{setBusy(null);}};
 if(!order?.orderId||!order?.email)return <main className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center"><h1 className="text-xl font-bold">No pending checkout found</h1><p className="mt-2 text-slate-600">Return to the store and place your order again.</p><Link className="mt-5 text-primary-dark font-semibold" to="/shop">Return to shop</Link></main>;
 const actions: {outcome:Outcome;label:string;style:string}[]=[
  {outcome:'success',label:'Simulate successful payment',style:'bg-primary text-on-primary'},
  {outcome:'failed',label:'Simulate declined payment',style:'border border-rose-200 text-rose-700'},
  {outcome:'cancelled',label:'Cancel payment',style:'border border-slate-200 text-slate-700'},
 ];
 return <main className="min-h-[65vh] bg-slate-50 px-4 py-12 flex items-center justify-center"><section className="w-full max-w-lg rounded-2xl border bg-white p-6 sm:p-8 shadow-sm">
  <p className="text-xs font-bold uppercase tracking-wider text-primary-dark">Development checkout</p><h1 className="mt-2 text-2xl font-bold text-slate-900">Choose a demo payment result</h1>
  <div className="mt-5 rounded-xl bg-slate-50 border p-4 text-sm"><div className="flex justify-between"><span className="text-slate-500">Order</span><b>{order.orderNumber}</b></div><div className="mt-2 flex justify-between"><span className="text-slate-500">Email</span><span>{order.email}</span></div><div className="mt-3 border-t pt-3 flex justify-between font-bold"><span>Total</span><span>{formatCurrency(order.total)}</span></div></div>
  <p className="mt-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">Simulation only. No card details are collected and no real money is charged.</p>
  {error&&<p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
  {result&&<p role="status" className={`mt-4 rounded-lg p-3 text-sm ${result.outcome==='success'?'bg-emerald-50 text-emerald-800':'bg-amber-50 text-amber-900'}`}>{result.message}</p>}
  {result?.outcome==='success'?<button onClick={()=>nav('/user?tab=orders')} className="mt-5 w-full rounded-xl bg-primary p-3 font-semibold text-on-primary">View my orders</button>:<div className="mt-5 grid gap-3">{actions.map(a=><button key={a.outcome} disabled={!!busy} onClick={()=>pay(a.outcome)} className={`rounded-xl p-3 text-sm font-semibold disabled:opacity-50 ${a.style}`}>{busy===a.outcome?'Processing…':a.label}</button>)}</div>}
  <p className="mt-5 text-center text-xs text-slate-500">Failed or cancelled attempts leave the order unpaid so you can retry.</p>
 </section></main>;
};
