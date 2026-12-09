import React, { useState } from 'react';
import { Card } from '../../common/Card.js';
import { Button } from '../../common/Button.js';
import { Sparkles, Send, Link2, DollarSign, TrendingUp, Tag, Wand2, Image } from 'lucide-react';
import { SourcingRequestDTO } from '../../../types/catalog.types.js';

interface SourcingFormCardProps {
  onSubmit: (data: SourcingRequestDTO) => Promise<void>;
  loading: boolean;
}

const PLATFORMS = [
  { name: 'AliExpress', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  { name: '1688 Factory', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  { name: 'Amazon', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { name: 'TikTok Shop', color: 'bg-[#f0faf9] text-[#0E8478] border-[#0E8478]/25' },
];

export const SourcingFormCard: React.FC<SourcingFormCardProps> = ({ onSubmit, loading }) => {
  const [productName, setProductName] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [productImage, setProductImage] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [dailyOrders, setDailyOrders] = useState('15');
  const [supplierType, setSupplierType] = useState<'CJ' | 'ZENDROP' | 'CUSTOM'>('CJ');
  const [notes, setNotes] = useState('');

  const handleLoadDemo = () => {
    setProductName('RGB Sunset Projection Atmosphere Lamp');
    setProductUrl('https://www.aliexpress.com/item/1005006123456789.html');
    setProductImage('https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&q=80');
    setTargetPrice('4.50');
    setDailyOrders('20');
    setNotes('Need US plug, remote control variant, and matte black finish.');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      productName: productName.trim() || undefined,
      productUrl: productUrl.trim(),
      productImage: productImage.trim() || undefined,
      targetPrice: targetPrice ? Number(targetPrice) : undefined,
      estimatedDailyOrders: Number(dailyOrders) || 10,
      notes: notes.trim() || undefined,
      supplierType,
    }).then(() => {
      setProductName(''); setProductUrl(''); setProductImage(''); setTargetPrice(''); setNotes('');
    }).catch(() => {});
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#0E8478]" />
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Submit Sourcing Query</h2>
        </div>
        <button
          type="button" onClick={handleLoadDemo}
          className="text-[11px] font-semibold text-[#0E8478] hover:text-white bg-[#f0faf9] hover:bg-[#0E8478] px-2.5 py-1 rounded-lg border border-[#0E8478]/25 transition-colors flex items-center gap-1"
        >
          <Wand2 className="w-3 h-3" /> Sample
        </button>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Sources:</span>
        {PLATFORMS.map((plat) => (
          <span key={plat.name} className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${plat.color}`}>{plat.name}</span>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Product Title</label>
          <div className="relative">
            <input type="text" required placeholder="e.g. RGB Sunset Atmosphere Lamp" value={productName} onChange={(e) => setProductName(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0E8478]" />
            <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Product Link</label>
          <div className="relative">
            <input type="url" required placeholder="https://aliexpress.com/item/..." value={productUrl} onChange={(e) => setProductUrl(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0E8478] font-mono" />
            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reference Image URL (Optional)</label>
          <div className="relative">
            <input type="url" placeholder="https://..." value={productImage} onChange={(e) => setProductImage(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0E8478] font-mono" />
            <Image className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Target ($)</label>
            <div className="relative">
              <input type="number" step="0.01" placeholder="4.50" value={targetPrice} onChange={(e) => setTargetPrice(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl pl-6 pr-2 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0E8478] font-mono font-bold" />
              <DollarSign className="w-3 h-3 text-slate-400 absolute left-2 top-2.5" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Orders/Day</label>
            <div className="relative">
              <input type="number" min="1" placeholder="20" value={dailyOrders} onChange={(e) => setDailyOrders(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl pl-6 pr-2 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0E8478]" />
              <TrendingUp className="w-3 h-3 text-slate-400 absolute left-2 top-2.5" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier</label>
            <select value={supplierType} onChange={(e) => setSupplierType(e.target.value as any)} className="w-full bg-white border border-slate-300 rounded-xl px-2 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0E8478]">
              <option value="CJ">CJ</option>
              <option value="ZENDROP">Zendrop</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Merchant Notes / Variants</label>
          <textarea rows={2} placeholder="e.g. US plug, matte black, custom box packaging" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#0E8478]" />
        </div>

        <Button variant="primary" type="submit" className="w-full" isLoading={loading}>
          <Send className="w-3.5 h-3.5" /> Submit Sourcing Query
        </Button>
      </form>
    </Card>
  );
};
