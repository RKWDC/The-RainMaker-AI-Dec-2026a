import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './auth';
import { useCompany } from './companyContext';
import { db } from './firebase';
import { doc, setDoc } from 'firebase/firestore';
import { OnboardingSourceDocument } from './automatedOnboarding';
import { EntityType } from '../types';

export interface QuickStartPrefill {
  mode?: 'capital' | 'customer';
  entityType?: EntityType;
  domain?: string;
  documents?: OnboardingSourceDocument[];
  autoStartAutomated?: boolean;
}

interface OnboardingContextType {
  isOpen: boolean;
  activeStep: number;
  prefill: QuickStartPrefill | null;
  openTour: (step?: number) => void;
  openQuickStart: (options?: QuickStartPrefill) => void;
  clearPrefill: () => void;
  closeTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (step: number) => void;
  completeTour: () => Promise<void>;
  hasSeenTour: boolean;
  totalSteps: number;
}

const TOTAL_STEPS = 3;
const OnboardingContext = createContext<OnboardingContextType>({} as OnboardingContextType);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { user, userProfile, isLookupOnlyMode } = useAuth();
  const { companies, loading: companiesLoading } = useCompany();
  const [isOpen, setIsOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [hasSeenTour, setHasSeenTour] = useState(true);
  const [prefill, setPrefill] = useState<QuickStartPrefill | null>(null);

  useEffect(() => {
    if (!user || companiesLoading) {
      if (!user) setIsOpen(false);
      return;
    }

    if (
      isLookupOnlyMode ||
      userProfile?.lookupOnlyMode === true ||
      (typeof window !== 'undefined' && window.location.pathname.startsWith('/lookup'))
    ) {
      setIsOpen(false);
      return;
    }

    const localKey = `rm_guided_onboarding_completed_${user.uid}`;
    const legacyKey = `cc_onboarding_completed_${user.uid}`;
    const localCompleted =
      localStorage.getItem(localKey) === 'true' || localStorage.getItem(legacyKey) === 'true';
    const profileCompleted = userProfile?.hasSeenOnboarding === true;
    const hasNoCompanies = companies.length === 0;

    if ((!localCompleted && !profileCompleted) || (hasNoCompanies && localStorage.getItem(localKey) !== 'true')) {
      setHasSeenTour(false);
      const timer = setTimeout(() => {
        setIsOpen(true);
        setActiveStep(0);
      }, 650);
      return () => clearTimeout(timer);
    } else {
      setHasSeenTour(true);
    }
  }, [user, userProfile, isLookupOnlyMode, companies.length, companiesLoading]);

  const openTour = useCallback((step: number = 0) => {
    setPrefill(null);
    setActiveStep(Math.max(0, Math.min(step, TOTAL_STEPS - 1)));
    setIsOpen(true);
  }, []);

  const openQuickStart = useCallback((options?: QuickStartPrefill) => {
    setPrefill(options || null);
    setActiveStep(options?.autoStartAutomated ? 2 : 0);
    setIsOpen(true);
  }, []);

  const clearPrefill = useCallback(() => {
    setPrefill(null);
  }, []);

  const closeTour = useCallback(() => {
    setIsOpen(false);
    setPrefill(null);
  }, []);

  const nextStep = useCallback(() => {
    setActiveStep((prev) => Math.min(prev + 1, TOTAL_STEPS - 1));
  }, []);

  const prevStep = useCallback(() => {
    setActiveStep((prev) => Math.max(prev - 1, 0));
  }, []);

  const goToStep = useCallback((step: number) => {
    setActiveStep(Math.max(0, Math.min(step, TOTAL_STEPS - 1)));
  }, []);

  const completeTour = useCallback(async () => {
    setIsOpen(false);
    setPrefill(null);
    setHasSeenTour(true);
    if (!user) return;

    localStorage.setItem(`rm_guided_onboarding_completed_${user.uid}`, 'true');
    localStorage.setItem(`cc_onboarding_completed_${user.uid}`, 'true');

    try {
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, { hasSeenOnboarding: true }, { merge: true });
    } catch (err) {
      console.warn('Could not save onboarding status to Firestore, saved locally:', err);
    }
  }, [user]);

  return (
    <OnboardingContext.Provider
      value={{
        isOpen,
        activeStep,
        prefill,
        openTour,
        openQuickStart,
        clearPrefill,
        closeTour,
        nextStep,
        prevStep,
        goToStep,
        completeTour,
        hasSeenTour,
        totalSteps: TOTAL_STEPS,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export const useOnboarding = () => useContext(OnboardingContext);
