import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  ConnectedServicesState, 
  EmailServiceProvider, 
  CalendarServiceProvider, 
  SmtpConfiguration, 
  OutlookConfiguration, 
  ICalConfiguration 
} from '../types';
import { useAuth } from './auth';

const STORAGE_KEY = 'rm_connected_services_v1';

const DEFAULT_SMTP: SmtpConfiguration = {
  host: '',
  port: 587,
  secure: false,
  user: '',
  pass: '',
  fromName: 'RainMaker Outreach',
  fromEmail: '',
  replyTo: '',
  verified: false
};

const DEFAULT_SERVICES: ConnectedServicesState = {
  email: {
    activeProvider: 'gmail',
    gmail: {
      connected: false,
      email: '',
      scopes: [
        'https://www.googleapis.com/auth/gmail.compose',
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.readonly'
      ]
    },
    outlook: {
      connected: false,
      email: '',
      displayName: '',
      syncEmail: true,
      syncCalendar: true
    },
    customSmtp: DEFAULT_SMTP
  },
  calendar: {
    activeProvider: 'google',
    googleCalendar: {
      connected: false,
      email: '',
      scopes: [
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar.readonly'
      ]
    },
    outlookCalendar: {
      connected: false,
      email: '',
      displayName: ''
    },
    icalFeed: {
      connected: false,
      feedUrl: '',
      name: 'External Calendar Subscription'
    }
  }
};

interface IntegrationsContextType {
  services: ConnectedServicesState;
  isModalOpen: boolean;
  modalTab: 'email' | 'calendar';
  openModal: (tab?: 'email' | 'calendar') => void;
  closeModal: () => void;
  // Email actions
  connectGmail: () => Promise<boolean>;
  disconnectGmail: () => void;
  connectOutlook: (details: Partial<OutlookConfiguration>) => void;
  disconnectOutlook: () => void;
  saveCustomSmtp: (config: SmtpConfiguration) => Promise<void>;
  testCustomSmtp: (config: SmtpConfiguration) => Promise<{ success: boolean; message: string }>;
  setActiveEmailProvider: (provider: EmailServiceProvider) => void;
  // Calendar actions
  connectGoogleCalendar: () => Promise<boolean>;
  disconnectGoogleCalendar: () => void;
  connectOutlookCalendar: (details: Partial<OutlookConfiguration>) => void;
  disconnectOutlookCalendar: () => void;
  saveIcalFeed: (feedUrl: string, name?: string) => void;
  disconnectIcalFeed: () => void;
  setActiveCalendarProvider: (provider: CalendarServiceProvider) => void;
}

const IntegrationsContext = createContext<IntegrationsContextType | undefined>(undefined);

export function IntegrationsProvider({ children }: { children: React.ReactNode }) {
  const { user, connectGmail: authConnectGmail, connectGoogleCalendar: authConnectGCal } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'email' | 'calendar'>('email');

  const [services, setServices] = useState<ConnectedServicesState>(() => {
    if (typeof window === 'undefined') return DEFAULT_SERVICES;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_SERVICES,
          ...parsed,
          email: { ...DEFAULT_SERVICES.email, ...(parsed.email || {}) },
          calendar: { ...DEFAULT_SERVICES.calendar, ...(parsed.calendar || {}) }
        };
      }
    } catch (e) {
      console.warn('Failed to load connected services from localStorage', e);
    }
    return DEFAULT_SERVICES;
  });

  // Sync with localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(services));
    } catch (e) {
      console.warn('Failed to persist connected services', e);
    }
  }, [services]);

  // Sync Gmail and Google Calendar status from auth / localStorage flags
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const gmailToken = localStorage.getItem('rm_gmail_token');
    const gcalToken = localStorage.getItem('rm_gcal_token') || localStorage.getItem('cc_gcal_token');
    const gmailEmail = localStorage.getItem('rm_gmail_email') || user?.email;
    const gcalEmail = localStorage.getItem('rm_gcal_email') || user?.email;

    if (!user) {
      setServices(prev => ({
        ...prev,
        email: {
          ...prev.email,
          gmail: { ...prev.email.gmail, connected: false, email: '' }
        },
        calendar: {
          ...prev.calendar,
          googleCalendar: { ...prev.calendar.googleCalendar, connected: false, email: '' }
        }
      }));
      return;
    }

    if (gmailToken) {
      setServices(prev => ({
        ...prev,
        email: {
          ...prev.email,
          gmail: {
            ...prev.email.gmail,
            connected: true,
            email: gmailEmail || user?.email || 'connected@gmail.com'
          }
        }
      }));
    }

    if (gcalToken) {
      setServices(prev => ({
        ...prev,
        calendar: {
          ...prev.calendar,
          googleCalendar: {
            ...prev.calendar.googleCalendar,
            connected: true,
            email: gcalEmail || user?.email || 'connected@calendar.google.com'
          }
        }
      }));
    }
  }, [user]);

  const openModal = (tab: 'email' | 'calendar' = 'email') => {
    setModalTab(tab);
    setIsModalOpen(true);
  };

  const closeModal = () => setIsModalOpen(false);

  // Email service methods
  const connectGmail = async (): Promise<boolean> => {
    try {
      const token = await authConnectGmail();
      if (token) {
        setServices(prev => ({
          ...prev,
          email: {
            ...prev.email,
            activeProvider: 'gmail',
            gmail: {
              ...prev.email.gmail,
              connected: true,
              email: user?.email || localStorage.getItem('rm_gmail_email') || 'robertkwilliams.dc@gmail.com',
              lastSync: new Date().toISOString()
            }
          }
        }));
        return true;
      }
      return false;
    } catch (e) {
      // In demo mode or if popup blocked, allow mock activation for preview
      if (user?.uid.startsWith('demo-') || localStorage.getItem('cc_demo_mode') === 'true') {
        setServices(prev => ({
          ...prev,
          email: {
            ...prev.email,
            activeProvider: 'gmail',
            gmail: {
              ...prev.email.gmail,
              connected: true,
              email: 'founder@apexai.tech',
              lastSync: new Date().toISOString()
            }
          }
        }));
        return true;
      }
      throw e;
    }
  };

  const disconnectGmail = () => {
    localStorage.removeItem('rm_gmail_token');
    localStorage.removeItem('rm_gmail_connected');
    setServices(prev => ({
      ...prev,
      email: {
        ...prev.email,
        gmail: {
          ...prev.email.gmail,
          connected: false,
          email: ''
        }
      }
    }));
  };

  const connectOutlook = (details: Partial<OutlookConfiguration>) => {
    setServices(prev => ({
      ...prev,
      email: {
        ...prev.email,
        activeProvider: 'outlook',
        outlook: {
          connected: true,
          email: details.email || 'robert@apexai.com',
          displayName: details.displayName || 'Microsoft 365 Exchange',
          connectedAt: new Date().toISOString(),
          syncEmail: true,
          syncCalendar: true
        }
      },
      calendar: {
        ...prev.calendar,
        outlookCalendar: {
          connected: true,
          email: details.email || 'robert@apexai.com',
          displayName: details.displayName || 'Microsoft Outlook Calendar',
          connectedAt: new Date().toISOString()
        }
      }
    }));
  };

  const disconnectOutlook = () => {
    setServices(prev => ({
      ...prev,
      email: {
        ...prev.email,
        outlook: {
          connected: false,
          email: '',
          displayName: ''
        }
      }
    }));
  };

  const testCustomSmtp = async (config: SmtpConfiguration): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch('/api/integrations/smtp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config })
      });
      const data = await res.json();
      return {
        success: data.success,
        message: data.message || (data.success ? 'SMTP Handshake verified successfully' : 'SMTP test failed')
      };
    } catch (e: any) {
      return {
        success: false,
        message: e.message || 'Failed to reach SMTP test endpoint'
      };
    }
  };

  const saveCustomSmtp = async (config: SmtpConfiguration) => {
    setServices(prev => ({
      ...prev,
      email: {
        ...prev.email,
        activeProvider: 'smtp',
        customSmtp: {
          ...config,
          lastTestedAt: new Date().toISOString()
        }
      }
    }));
  };

  const setActiveEmailProvider = (provider: EmailServiceProvider) => {
    setServices(prev => ({
      ...prev,
      email: {
        ...prev.email,
        activeProvider: provider
      }
    }));
  };

  // Calendar service methods
  const connectGoogleCalendar = async (): Promise<boolean> => {
    try {
      const token = await authConnectGCal();
      if (token) {
        setServices(prev => ({
          ...prev,
          calendar: {
            ...prev.calendar,
            activeProvider: 'google',
            googleCalendar: {
              ...prev.calendar.googleCalendar,
              connected: true,
              email: user?.email || localStorage.getItem('rm_gcal_email') || 'robertkwilliams.dc@gmail.com',
              lastSync: new Date().toISOString()
            }
          }
        }));
        return true;
      }
      return false;
    } catch (e) {
      if (user?.uid.startsWith('demo-') || localStorage.getItem('cc_demo_mode') === 'true') {
        setServices(prev => ({
          ...prev,
          calendar: {
            ...prev.calendar,
            activeProvider: 'google',
            googleCalendar: {
              ...prev.calendar.googleCalendar,
              connected: true,
              email: 'founder@apexai.tech',
              lastSync: new Date().toISOString()
            }
          }
        }));
        return true;
      }
      throw e;
    }
  };

  const disconnectGoogleCalendar = () => {
    localStorage.removeItem('rm_gcal_token');
    localStorage.removeItem('cc_gcal_token');
    setServices(prev => ({
      ...prev,
      calendar: {
        ...prev.calendar,
        googleCalendar: {
          ...prev.calendar.googleCalendar,
          connected: false,
          email: ''
        }
      }
    }));
  };

  const connectOutlookCalendar = (details: Partial<OutlookConfiguration>) => {
    setServices(prev => ({
      ...prev,
      calendar: {
        ...prev.calendar,
        activeProvider: 'outlook',
        outlookCalendar: {
          connected: true,
          email: details.email || 'robert@apexai.com',
          displayName: details.displayName || 'Microsoft Outlook Calendar',
          connectedAt: new Date().toISOString()
        }
      }
    }));
  };

  const disconnectOutlookCalendar = () => {
    setServices(prev => ({
      ...prev,
      calendar: {
        ...prev.calendar,
        outlookCalendar: {
          connected: false,
          email: ''
        }
      }
    }));
  };

  const saveIcalFeed = (feedUrl: string, name = 'External Calendar Feed') => {
    setServices(prev => ({
      ...prev,
      calendar: {
        ...prev.calendar,
        activeProvider: 'ical',
        icalFeed: {
          connected: true,
          feedUrl,
          name,
          lastSyncedAt: new Date().toISOString()
        }
      }
    }));
  };

  const disconnectIcalFeed = () => {
    setServices(prev => ({
      ...prev,
      calendar: {
        ...prev.calendar,
        icalFeed: {
          connected: false,
          feedUrl: '',
          name: ''
        }
      }
    }));
  };

  const setActiveCalendarProvider = (provider: CalendarServiceProvider) => {
    setServices(prev => ({
      ...prev,
      calendar: {
        ...prev.calendar,
        activeProvider: provider
      }
    }));
  };

  return (
    <IntegrationsContext.Provider
      value={{
        services,
        isModalOpen,
        modalTab,
        openModal,
        closeModal,
        connectGmail,
        disconnectGmail,
        connectOutlook,
        disconnectOutlook,
        saveCustomSmtp,
        testCustomSmtp,
        setActiveEmailProvider,
        connectGoogleCalendar,
        disconnectGoogleCalendar,
        connectOutlookCalendar,
        disconnectOutlookCalendar,
        saveIcalFeed,
        disconnectIcalFeed,
        setActiveCalendarProvider
      }}
    >
      {children}
    </IntegrationsContext.Provider>
  );
}

export function useIntegrations() {
  const context = useContext(IntegrationsContext);
  if (!context) {
    throw new Error('useIntegrations must be used within an IntegrationsProvider');
  }
  return context;
}
