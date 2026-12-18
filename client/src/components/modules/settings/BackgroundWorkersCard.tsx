import React, { useEffect, useState } from 'react';
import { Card } from '../../common/Card.js';
import { CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { apiClient } from '../../../services/api.client.js';

export const BackgroundWorkersCard: React.FC = () => {
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  const checkHealth = async () => {
    setChecking(true);
    try {
      const res = await apiClient.get('/health');
      setApiHealthy(res.data?.status === 'healthy');
    } catch {
      setApiHealthy(false);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          {apiHealthy === false ? (
            <AlertCircle className="w-5 h-5 text-rose-600" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-primary-dark" />
          )}
          <h3 className="text-sm font-bold text-slate-900">Worker &amp; API Schedules</h3>
        </div>
        <button type="button" onClick={checkHealth} disabled={checking} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-primary-dark">
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} /> Ping API
        </button>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-slate-700 font-medium">Backend API (/health)</span>
          <span className={`font-bold ${apiHealthy === false ? 'text-rose-600' : 'text-primary-dark'}`}>
            {apiHealthy === null ? 'Checking...' : apiHealthy ? 'Healthy' : 'Unreachable'}
          </span>
        </div>
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-slate-700 font-medium">holdBuffer.worker (Safety hold release)</span>
          <span className="text-slate-600 font-semibold">Every 2 mins</span>
        </div>
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-slate-700 font-medium">trackingSync.job (USPS/CJ sync)</span>
          <span className="text-slate-600 font-semibold">Every 15 mins</span>
        </div>
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-slate-700 font-medium">retryBilling.job (Billing recovery)</span>
          <span className="text-slate-600 font-semibold">Hourly</span>
        </div>
      </div>
    </Card>
  );
};
