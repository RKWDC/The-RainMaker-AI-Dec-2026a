import { auth } from './firebase';

// Global Fetch Interceptor to ensure every client API call sends user identity
// so server-side compute, tokens, and costs are accurately tracked to real users.

let interceptorInstalled = false;

// Standalone safe fetch wrapper with identity headers attached
export async function authFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const originalFetch = window.fetch ? window.fetch.bind(window) : fetch;

  try {
    const urlString = typeof input === 'string' 
      ? input 
      : input instanceof URL 
        ? input.toString() 
        : input.url;

    if (
      urlString.startsWith('/api/') && 
      !urlString.startsWith('/api/admin/usage-summary') &&
      !urlString.startsWith('/api/admin/usage-telemetry')
    ) {
      const currentUser = auth.currentUser;
      const currentEmail = currentUser?.email || localStorage.getItem('rm_user_email') || 'RobertKWilliams.DC@gmail.com';
      const currentName = currentUser?.displayName || localStorage.getItem('rm_user_name') || currentEmail.split('@')[0];
      const currentUid = currentUser?.uid || localStorage.getItem('rm_user_id') || `usr_${currentEmail.replace(/[^a-z0-9]/g, '_')}`;
      
      let activeCompanyName = 'RainMaker Workspace';
      let activeCompanyId = '';
      try {
        const compRaw = localStorage.getItem('rm_active_company_v2');
        if (compRaw) {
          const comp = JSON.parse(compRaw);
          if (comp?.name) activeCompanyName = comp.name;
          if (comp?.id) activeCompanyId = comp.id;
        }
      } catch (e) {}

      const headers = new Headers(init?.headers || {});
      if (!headers.has('x-user-email')) headers.set('x-user-email', currentEmail);
      if (!headers.has('x-user-name')) headers.set('x-user-name', currentName);
      if (!headers.has('x-user-id')) headers.set('x-user-id', currentUid);
      if (!headers.has('x-company-name')) headers.set('x-company-name', activeCompanyName);
      if (activeCompanyId && !headers.has('x-company-id')) headers.set('x-company-id', activeCompanyId);

      const newInit: RequestInit = {
        ...init,
        headers
      };

      return originalFetch(input, newInit);
    }
  } catch (err) {
    // If header appending fails, proceed with raw fetch
  }

  return originalFetch(input, init);
}

export function setupApiTelemetryInterceptor() {
  if (interceptorInstalled || typeof window === 'undefined') return;
  interceptorInstalled = true;

  try {
    // Check if window.fetch exists
    if (!window.fetch) return;

    const originalFetch = window.fetch.bind(window);

    const wrappedFetch = function(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      try {
        const urlString = typeof input === 'string' 
          ? input 
          : input instanceof URL 
            ? input.toString() 
            : input.url;

        // Only attach identity headers to internal API endpoints, skip telemetry summary polling to prevent cycles
        if (
          urlString.startsWith('/api/') && 
          !urlString.startsWith('/api/admin/usage-summary') &&
          !urlString.startsWith('/api/admin/usage-telemetry')
        ) {
          const currentUser = auth.currentUser;
          const currentEmail = currentUser?.email || localStorage.getItem('rm_user_email') || 'RobertKWilliams.DC@gmail.com';
          const currentName = currentUser?.displayName || localStorage.getItem('rm_user_name') || currentEmail.split('@')[0];
          const currentUid = currentUser?.uid || localStorage.getItem('rm_user_id') || `usr_${currentEmail.replace(/[^a-z0-9]/g, '_')}`;
          
          let activeCompanyName = 'RainMaker Workspace';
          let activeCompanyId = '';
          try {
            const compRaw = localStorage.getItem('rm_active_company_v2');
            if (compRaw) {
              const comp = JSON.parse(compRaw);
              if (comp?.name) activeCompanyName = comp.name;
              if (comp?.id) activeCompanyId = comp.id;
            }
          } catch (e) {}

          const headers = new Headers(init?.headers || {});
          if (!headers.has('x-user-email')) headers.set('x-user-email', currentEmail);
          if (!headers.has('x-user-name')) headers.set('x-user-name', currentName);
          if (!headers.has('x-user-id')) headers.set('x-user-id', currentUid);
          if (!headers.has('x-company-name')) headers.set('x-company-name', activeCompanyName);
          if (activeCompanyId && !headers.has('x-company-id')) headers.set('x-company-id', activeCompanyId);

          const newInit: RequestInit = {
            ...init,
            headers
          };

          return originalFetch(input, newInit);
        }
      } catch (err) {
        // Fallback silently
      }

      return originalFetch(input, init);
    };

    // Safely attempt interception without throwing if window.fetch is a getter-only property
    let assigned = false;
    try {
      const windowDesc = Object.getOwnPropertyDescriptor(window, 'fetch');
      const protoDesc = typeof Window !== 'undefined' && Window.prototype ? Object.getOwnPropertyDescriptor(Window.prototype, 'fetch') : null;
      const canDirectAssign = (windowDesc && (windowDesc.writable || !!windowDesc.set)) || 
                              (!windowDesc && protoDesc && (protoDesc.writable || !!protoDesc.set));
      
      if (canDirectAssign) {
        (window as any).fetch = wrappedFetch;
        assigned = true;
      }
    } catch {
      // Direct assignment threw or was disallowed
    }

    if (!assigned) {
      try {
        Object.defineProperty(window, 'fetch', {
          value: wrappedFetch,
          writable: true,
          configurable: true,
          enumerable: true
        });
        assigned = true;
      } catch {
        // Object.defineProperty on window failed
      }
    }

    if (!assigned && typeof Window !== 'undefined' && Window.prototype) {
      try {
        Object.defineProperty(Window.prototype, 'fetch', {
          value: wrappedFetch,
          writable: true,
          configurable: true,
          enumerable: true
        });
        assigned = true;
      } catch {
        // Window.prototype modification failed
      }
    }

    // Safely guard Response.prototype.json against unexpected HTML/doctype fallback payloads
    if (typeof Response !== 'undefined' && Response.prototype && Response.prototype.json) {
      const origResJson = Response.prototype.json;
      Response.prototype.json = async function() {
        const contentType = this.headers?.get?.('content-type') || '';
        if (contentType.includes('text/html')) {
          const text = await this.text();
          console.warn(`[Safe JSON Parse] Intercepted HTML response for ${this.url || 'request'}:`, text.slice(0, 100));
          return {
            error: `Server returned non-JSON response (${this.status} ${this.statusText || 'Error'})`,
            status: this.status,
            result: null
          };
        }
        try {
          const clone = this.clone();
          const text = await clone.text();
          if (text.trim().startsWith('<') || text.trim().startsWith('<!doctype') || text.trim().startsWith('<!DOCTYPE')) {
            console.warn(`[Safe JSON Parse] Intercepted HTML doctype payload for ${this.url}:`, text.slice(0, 100));
            return {
              error: `Server returned non-JSON response (${this.status} ${this.statusText || 'Error'})`,
              status: this.status,
              result: null
            };
          }
          return await origResJson.call(this);
        } catch (parseErr) {
          console.warn(`[Safe JSON Parse] JSON parse failed for ${this.url}:`, parseErr);
          return {
            error: 'Invalid JSON response from server',
            status: this.status,
            result: null
          };
        }
      };
    }
  } catch (err) {
    console.warn('[Telemetry Interceptor] Non-critical setup error:', err);
  }
}
