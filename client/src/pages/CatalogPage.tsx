import { queryValue } from "../utils/query";
import { useSearchParams, A } from "@solidjs/router";
import { PageContainer } from "../components/layout/PageContainer";
import { SkuMappingTable } from "../components/modules/catalog/SkuMappingTable";
import { SkuMappingModal } from "../components/modules/catalog/SkuMappingModal";
import { CatalogSummaryCards } from "../components/modules/catalog/CatalogSummaryCards";
import { CatalogHowItWorks } from "../components/modules/catalog/CatalogHowItWorks";
import { useSkuMappings } from "../hooks/useSkuMappings";
import { catalogService } from "../services/catalogService";
import { useNotification } from "../context/NotificationContext";
import { Button } from "../components/common/Button";
import { SkuMapping } from "../types/catalog.types";
import { Plus, Search, ExternalLink, RefreshCw } from "lucide-solid";
import { createSignal, createEffect, createMemo, ParentComponent } from "solid-js";
export const CatalogPage: ParentComponent = () => {
  const {
    showToast
  } = useNotification();
  const [searchParams] = useSearchParams();
  const {
    mappings,
    loading,
    refresh
  } = useSkuMappings();
  const [isMappingModalOpen, setIsMappingModalOpen] = createSignal(false);
  const [editingMapping, setEditingMapping] = createSignal<Partial<SkuMapping> | null>(null);
  const [saving, setSaving] = createSignal(false);
  const [searchQuery, setSearchQuery] = createSignal('');
  const [activeFilter, setActiveFilter] = createSignal<'ALL' | 'CJ' | 'BACKUP'>('ALL');
  const [defaultPricing, setDefaultPricing] = createSignal({
    multiplier: 2.5,
    buffer: 3.0
  });
  createEffect(() => {
    catalogService.getPricingRules().then(r => {
      if (r) setDefaultPricing({
        multiplier: r.globalMultiplier || 2.5,
        buffer: r.shippingBuffer || 3.0
      });
    }).catch(() => {});
  });
  createEffect(() => {
    const newSku = queryValue(searchParams.newSku);
    if (!newSku) return;
    setEditingMapping({
      storeSku: newSku,
      productName: queryValue(searchParams.name) || '',
      primarySupplier: 'CJ',
      primarySupplierSku: newSku,
      primaryCostPrice: Number(queryValue(searchParams.cost)) || 10.0,
      primaryShippingCost: 3.5,
      backupSupplier: 'ZENDROP',
      backupSupplierSku: '',
      backupCostPrice: (Number(queryValue(searchParams.cost)) || 10.0) + 1.0,
      markupMultiplier: defaultPricing().multiplier,
      shippingBufferUsd: defaultPricing().buffer,
      productImage: queryValue(searchParams.image) || '',
      isActive: true
    });
    setIsMappingModalOpen(true);
  });
  const filteredMappings = createMemo(() => {
    return mappings().filter(m => {
      const q = searchQuery().toLowerCase().trim();
      const matchesSearch = !q || m.productName.toLowerCase().includes(q) || m.storeSku.toLowerCase().includes(q) || m.primarySupplierSku && m.primarySupplierSku.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (activeFilter() === 'CJ') return m.primarySupplier === 'CJ';
      if (activeFilter() === 'BACKUP') return !!m.backupSupplier;
      return true;
    });
  }, [mappings(), searchQuery(), activeFilter()]);
  const cjConnectedCount = mappings().filter(m => m.primarySupplier === 'CJ').length;
  const backupProtectedCount = mappings().filter(m => !!m.backupSupplier).length;
  const handleOpenCreateMapping = () => {
    setEditingMapping({
      storeSku: '',
      productName: '',
      primarySupplier: 'CJ',
      primarySupplierSku: '',
      primaryCostPrice: 10.0,
      primaryShippingCost: 3.5,
      backupSupplier: 'ZENDROP',
      backupSupplierSku: '',
      backupCostPrice: 11.0,
      markupMultiplier: defaultPricing().multiplier,
      shippingBufferUsd: defaultPricing().buffer,
      isActive: true
    });
    setIsMappingModalOpen(true);
  };
  const handleSaveMapping = async (e: Event) => {
    e.preventDefault();
    const mapping = editingMapping();
    if (!mapping?.storeSku || !mapping.productName) {
      showToast('warning', 'Missing Fields', 'Store SKU and Product Name are required.');
      return;
    }
    try {
      setSaving(true);
      await catalogService.saveMapping(mapping);
      showToast('success', 'Product Price & Rule Saved', `SKU ${mapping.storeSku} price saved as $${Number(mapping.calculatedSellingPrice || 0).toFixed(2)}.`);
      setIsMappingModalOpen(false);
      refresh();
    } catch (err: any) {
      showToast('error', 'Save Failed', err.message);
    } finally {
      setSaving(false);
    }
  };
  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to remove this product routing rule?')) return;
    try {
      await catalogService.deleteMapping(id);
      showToast('success', 'Rule Removed', 'The product routing rule was deleted.');
      refresh();
    } catch (err: any) {
      showToast('error', 'Delete Failed', err.message);
    }
  };
  return <PageContainer title="Store Products & Supplier Routing" subtitle="Manage your store products, automated fulfillment with CJ Dropshipping, and profit margins" action={<div class="flex items-center gap-2">
          <A href="/admin/cj-products">
            <Button variant="outline" size="sm" className="text-xs font-semibold">
              Browse CJ Marketplace <ExternalLink class="w-3.5 h-3.5 ml-1" />
            </Button>
          </A>
          <Button variant="primary" size="sm" onClick={handleOpenCreateMapping} className="text-xs font-semibold">
            <Plus class="w-3.5 h-3.5 mr-1" />
            Add Custom Rule
          </Button>
        </div>}>
      <CatalogHowItWorks />

      <CatalogSummaryCards totalProducts={mappings().length} cjConnectedCount={cjConnectedCount} backupProtectedCount={backupProtectedCount} avgMarkup={2.5} />

      <div class="space-y-3 pt-2">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <h2 class="text-base font-bold text-slate-900">Store Products</h2>
            <span class="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono font-bold border border-slate-200">
              {filteredMappings().length}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="relative">
              <Search class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={searchQuery()} onChange={e => setSearchQuery(e.target.value)} placeholder="Search products or SKU..." class="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-500 w-52" />
            </div>

            <div class="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              {[{
              id: 'ALL',
              label: 'All Products'
            }, {
              id: 'CJ',
              label: 'CJ Dropship'
            }, {
              id: 'BACKUP',
              label: 'With Backup'
            }].map(tab => <button onClick={() => setActiveFilter(tab.id as any)} class={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-all ${activeFilter() === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
                  {tab.label}
                </button>)}
            </div>

            <Button variant="ghost" size="sm" onClick={refresh} title="Refresh catalog" className="p-1.5 text-slate-500 hover:text-slate-900">
              <RefreshCw class="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        <SkuMappingTable mappings={filteredMappings()} loading={loading()} onEditMapping={m => {
        setEditingMapping(m);
        setIsMappingModalOpen(true);
      }} onDeleteMapping={handleDelete} />
      </div>

      <SkuMappingModal isOpen={isMappingModalOpen()} onClose={() => setIsMappingModalOpen(false)} mapping={editingMapping()} onChangeMapping={setEditingMapping} onSave={handleSaveMapping} saving={saving()} />
    </PageContainer>;
};
