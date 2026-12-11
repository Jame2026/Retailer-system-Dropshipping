import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../src/context/AuthContext.js';
import { apiClient } from '../src/services/api.client.js';
vi.mock('../src/services/api.client.js', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
const get = vi.mocked(apiClient.get);
const profile = { id:'staff-1', email:'staff@example.test', name:'Test Staff', role:'operator' };
function View() {
 const auth = useAuth();
 return <div><output data-testid="state">{JSON.stringify({loading:auth.isLoading, authenticated:auth.isAuthenticated, user:auth.user?.id ?? null, token:auth.token})}</output>
 <button onClick={auth.logout}>Logout</button><button onClick={() => auth.setSession(profile.email,'new-token',profile)}>Set session</button></div>;
}
function mount() { return render(<AuthProvider><View /></AuthProvider>); }
function state() { return JSON.parse(screen.getByTestId('state').textContent || '{}'); }
describe('AuthProvider session lifecycle', () => {
 beforeEach(() => { localStorage.clear(); get.mockReset(); vi.spyOn(console,'warn').mockImplementation(() => {}); });
 it('clears orphaned user data when there is no token', async () => {
  localStorage.setItem('retailer_auth_user',JSON.stringify(profile)); mount();
  await waitFor(() => expect(state().loading).toBe(false));
  expect(state().authenticated).toBe(false); expect(localStorage.getItem('retailer_auth_user')).toBeNull(); expect(get).not.toHaveBeenCalled();
 });
 it('refreshes the profile from the verified server session', async () => {
  localStorage.setItem('retailer_auth_token','saved-token'); localStorage.setItem('retailer_auth_user',JSON.stringify({...profile,name:'Stale'}));
  get.mockResolvedValue({data:{success:true,data:profile}} as any); mount();
  await waitFor(() => expect(state()).toMatchObject({loading:false,authenticated:true,user:'staff-1',token:'saved-token'}));
  expect(JSON.parse(localStorage.getItem('retailer_auth_user') || '{}').name).toBe('Test Staff');
 });
 it('clears a rejected 401 session', async () => {
  localStorage.setItem('retailer_auth_token','expired'); localStorage.setItem('retailer_auth_user',JSON.stringify(profile));
  get.mockRejectedValue(Object.assign(new Error('expired'),{status:401})); mount();
  await waitFor(() => expect(state()).toMatchObject({loading:false,authenticated:false,user:null,token:null}));
  expect(localStorage.getItem('retailer_auth_token')).toBeNull();
 });
 it('keeps the session when verification fails transiently', async () => {
  localStorage.setItem('retailer_auth_token','offline-token'); localStorage.setItem('retailer_auth_user',JSON.stringify(profile));
  get.mockRejectedValue(new Error('Network unavailable')); mount();
  await waitFor(() => expect(state().loading).toBe(false));
  expect(state()).toMatchObject({authenticated:true,user:'staff-1',token:'offline-token'});
 });
 it('does not restore a session when verification finishes after logout', async () => {
  localStorage.setItem('retailer_auth_token','pending-token'); localStorage.setItem('retailer_auth_user',JSON.stringify(profile));
  let resolveRequest!: (value:any) => void;
  get.mockReturnValue(new Promise(resolve => { resolveRequest=resolve; }) as any); mount();
  fireEvent.click(screen.getByRole('button',{name:'Logout'}));
  await act(async () => resolveRequest({data:{success:true,data:profile}}));
  expect(state()).toMatchObject({authenticated:false,user:null,token:null});
  expect(localStorage.getItem('retailer_auth_token')).toBeNull();
 });
 it('syncs logout performed in another browser tab', async () => {
  localStorage.setItem('retailer_auth_token','shared-token'); localStorage.setItem('retailer_auth_user',JSON.stringify(profile));
  get.mockRejectedValue(new Error('offline')); mount();
  await waitFor(() => expect(state().loading).toBe(false));
  localStorage.removeItem('retailer_auth_token'); localStorage.removeItem('retailer_auth_user');
  act(() => window.dispatchEvent(new StorageEvent('storage',{key:'retailer_auth_token'})));
  expect(state()).toMatchObject({authenticated:false,user:null,token:null});
 });
 it('persists a new session and clears it on logout', async () => {
  mount(); await waitFor(() => expect(state().loading).toBe(false));
  fireEvent.click(screen.getByRole('button',{name:'Set session'}));
  expect(state()).toMatchObject({authenticated:true,user:'staff-1',token:'new-token'});
  fireEvent.click(screen.getByRole('button',{name:'Logout'}));
  expect(state()).toMatchObject({authenticated:false,user:null,token:null});
  expect(localStorage.getItem('retailer_auth_user')).toBeNull();
 });
});
 it('clears a token when the verification endpoint returns an invalid profile', async () => {
  localStorage.setItem('retailer_auth_token','bad-profile-token');
  localStorage.setItem('retailer_auth_user',JSON.stringify(profile));
  get.mockResolvedValue({data:{success:true,data:{id:'staff-1',name:'Missing email and role'}}} as any);
  mount();
  await waitFor(() => expect(state()).toMatchObject({loading:false,authenticated:false,user:null,token:null}));
  expect(localStorage.getItem('retailer_auth_token')).toBeNull();
 });
