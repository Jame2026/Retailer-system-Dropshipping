import { Navigate } from '@solidjs/router';
import { Show, type ParentComponent, type JSX } from 'solid-js';
import { useAuth } from '../../context/AuthContext';
interface ProtectedRouteProps {
  children: JSX.Element;
}
export const ProtectedRoute: ParentComponent<ProtectedRouteProps> = props => {
  const {
    isAuthenticated,
    isLoading
  } = useAuth();
  return <Show when={!isLoading()} fallback={<div class="p-8 text-sm text-slate-500">Checking session...</div>}>
      <Show when={isAuthenticated()} fallback={<Navigate href="/" />}>
        {props.children}
      </Show>
    </Show>;
};
export default ProtectedRoute;
