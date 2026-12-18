import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, NavLink } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer.js';
import { SkuMappingTable } from '../components/modules/catalog/SkuMappingTable.js';
import { SkuMappingModal } from '../components/modules/catalog/SkuMappingModal.js';
import { CatalogSummaryCards } from '../components/modules/catalog/CatalogSummaryCards.js';
import { CatalogHowItWorks } from '../components/modules/catalog/CatalogHowItWorks.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { Pagination } from '../components/common/Pagination.js';
import { useSkuMappings } from '../hooks/useSkuMappings.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { catalogService } from '../services/catalogService.js';
import { useNotification } from '../context/NotificationContext.js';
import { Button } from '../components/common/Button.js';
import { SkuMapping } from '../types/catalog.types.js';
import { Plus, Search, ExternalLink, RefreshCw } from 'lucide-react';

export const CatalogPage: React.FC = () => {
  const { showToast } = useNotification();
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'CJ' | 'BACKUP' | 'PAUSED'>('ALL');
  const debouncedSearch = useDebounce(searchQuery, 350);
  const { mappings, total, loading, error, refresh } = useSkuMappings(page, 25, debouncedSearch, activeFilter);
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);
  const [editingMapping, setEditingMapping] = useState<Partial<SkuMapping> | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [defaultPricing, setDefaultPricing] = useState({ multiplier: 2.5, buffer: 3.0 });

  useEffect(() => {
    catalogService.getPricingRules().then((r) => {
      if (r) setDefaultPricing({ multiplier: r.globalMultiplier || 2.5, buffer: r.shippingBuffer || 3.0 });
    }).catch(() => {});
  }, []);

  const newSkuParam = searchParams.get('newSku');
  useEffect(() => {
    if (!newSkuParam) return;
    setEditingMapping({
      storeSku: newSkuParam, productName: searchParams.get('name') || '', primarySupplier: 'CJ',
      primarySupplierSku: newSkuParam, primaryCostPrice: Number(searchParams.get('cost')) || 10.0,
      primaryShippingCost: 3.5, backupSupplier: undefined, backupSupplierSku: '',
      backupCostPrice: (Number(searchParams.get('cost')) || 10.0) + 1.0,
      markupMultiplier: defaultPricing.multiplier, shippingBufferUsd: defaultPricing.buffer,
      productImage: searchParams.get('image') || '', isActive: true,
    });
    setIsMappingModalOpen(true);
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newSkuParam]);

  const filteredMappings = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return mappings.filter((m) => {
      const matchesSearch =
        !q || m.productName.toLowerCase().includes(q) || m.storeSku.toLowerCase().includes(q) ||
        (m.primarySupplierSku && m.primarySupplierSku.toLowerCase().includes(q));
      if (!matchesSearch) return false;
      if (activeFilter === 'CJ') return m.primarySupplier === 'CJ';
      if (activeFilter === 'BACKUP') return !!m.backupSupplier;
      if (activeFilter === 'PAUSED') return !m.isActive;
      return true;
    });
  }, [mappings, searchQuery, activeFilter]);

  const cjConnectedCount = mappings.filter((m) => m.primarySupplier === 'CJ').length;
  const backupProtectedCount = mappings.filter((m) => !!m.backupSupplier).length;
  const avgMarkup = mappings.length > 0
    ? Number((mappings.reduce((sum, m) => sum + Number(m.markupMultiplier || defaultPricing.multiplier), 0) / mappings.length).toFixed(1))
    : defaultPricing.multiplier;

  const handleOpenCreateMapping = () => {
    setEditingMapping({
      storeSku: '', productName: '', primarySupplier: 'CJ', primarySupplierSku: '',
      primaryCostPrice: 10.0, primaryShippingCost: 3.5, backupSupplier: undefined, backupSupplierSku: '',
      backupCostPrice: 11.0, markupMultiplier: defaultPricing.multiplier,
      shippingBufferUsd: defaultPricing.buffer, productImage: '', isActive: true,
    });
    setIsMappingModalOpen(true);
  };

  const handleSaveMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMapping?.storeSku || !editingMapping?.productName) {
      showToast('warning', 'Missing Fields', 'Store SKU and Product Name are required.');
      return;
    }
    try {
      setSaving(true);
      const saved = await catalogService.saveMapping(editingMapping);
      const finalPrice = saved?.calculatedSellingPrice ?? editingMapping.calculatedSellingPrice ?? 0;
      showToast('success', 'Product Rule Saved', `SKU ${editingMapping.storeSku} active at $${Number(finalPrice).toFixed(2)}.`);
      setIsMappingModalOpen(false);
      refresh();
    } catch (err: any) {
      showToast('error', 'Save Failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (mapping: SkuMapping) => {
    try {
      await catalogService.saveMapping({ ...mapping, isActive: !mapping.isActive });
      showToast('success', mapping.isActive ? 'Mapping Paused' : 'Mapping Activated', `SKU ${mapping.storeSku} updated.`);
      refresh();
    } catch (err: any) {
      showToast('error', 'Update Failed', err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    const id = deleteTargetId;
    setDeleteTargetId(null);
    try {
      await catalogService.deleteMapping(id);
      showToast('success', 'Rule Removed', 'The product routing rule was deleted.');
      refresh();
    } catch (err: any) {
      showToast('error', 'Delete Failed', err.message);
    }
  };

  return (
    <PageContainer
      title="SKU Mappings & Supplier Routing"
      subtitle="Manage store products, automated fulfillment with CJ Dropshipping, and profit margins"
      action={
        <div className="flex items-center gap-2">
          <NavLink to="/admin/products">
            <Button variant="outline" size="sm" className="text-xs font-semibold">
              Browse CJ Marketplace <ExternalLink className="w-3.5 h-3.5 ml-1" />
            </Button>
          </NavLink>
          <Button variant="primary" size="sm" onClick={handleOpenCreateMapping} className="text-xs font-semibold">
            <Plus className="w-3.5 h-3.5 mr-1" /> Add Custom Rule
          </Button>
        </div>
      }
    >
      <CatalogHowItWorks />
      <CatalogSummaryCards totalProducts={total || mappings.length} cjConnectedCount={activeFilter === 'ALL' ? total || cjConnectedCount : cjConnectedCount} backupProtectedCount={backupProtectedCount} avgMarkup={avgMarkup} />

      {error && <ErrorState variant="banner" title="Catalog Load Warning" message={error} onRetry={refresh} isRetrying={loading} />}

      <div className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Mapped SKUs</h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono font-bold border border-slate-200">
              {filteredMappings.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                aria-label="Search SKU mappings"
                placeholder="Search products or SKU..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-primary w-52"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'CJ', label: 'CJ Primary' },
                { id: 'BACKUP', label: 'With Backup' },
                { id: 'PAUSED', label: 'Paused' },
              ].map((tab) => (
                <button
                  key={tab.id} type="button" onClick={() => { setActiveFilter(tab.id as any); setPage(1); }}
                  className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-all ${
                    activeFilter === tab.id ? 'bg-white text-primary-dark shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Button variant="ghost" size="sm" onClick={() => { void refresh(); }} title="Refresh catalog" className="p-1.5 text-slate-500 hover:text-primary-dark">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        <SkuMappingTable
          mappings={filteredMappings} loading={loading}
          onEditMapping={(m) => { setEditingMapping(m); setIsMappingModalOpen(true); }}
          onDeleteMapping={(id) => setDeleteTargetId(id)}
          onToggleActive={handleToggleActive}
        />

        <Pagination page={page} totalPages={Math.max(1, Math.ceil(total / 25))} onPageChange={setPage} totalCount={total} pageSize={25} className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm" />
      </div>

      <SkuMappingModal
        isOpen={isMappingModalOpen} onClose={() => setIsMappingModalOpen(false)}
        mapping={editingMapping} onChangeMapping={setEditingMapping} onSave={handleSaveMapping} saving={saving}
      />

      <ConfirmDialog
        open={Boolean(deleteTargetId)} title="Delete SKU Mapping"
        message="Remove this custom supplier routing and pricing rule? Store orders referencing this SKU will fall back to manual review."
        confirmLabel="Delete Rule" destructive onCancel={() => setDeleteTargetId(null)} onConfirm={handleConfirmDelete}
      />
    </PageContainer>
  );
};
