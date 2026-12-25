'use client';

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { MobileNumberForm } from './MobileNumberForm';
import { OtpVerification } from './OtpVerification';
import { PasskeyLogin } from './PasskeyLogin';
import { PasskeyRegistration } from './PasskeyRegistration';
import { RecoveryScreen } from './RecoveryScreen';
import { useAuth } from '../hooks/useAuth';
import { usePasskey } from '../hooks/usePasskey';
import { useAuthContext } from '@/contexts/AuthProvider';
import { errorMessage } from '@/services/api';
import { AuthApi } from '../services/authApi';
import type { AuthFlowStep } from '../types';

interface AuthenticationFlowProps {
  initialStep?: AuthFlowStep;
}

export function AuthenticationFlow({ initialStep = 'MOBILE_INPUT' }: AuthenticationFlowProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuthContext();
  const { requestOtp, verifyOtp, demoSignIn, loading: authLoading, error: authError, clearError } = useAuth();
  const {
    isSupported: passkeySupported,
    loginWithPasskey,
    registerPasskey,
    loading: passkeyLoading,
    error: passkeyError,
    clearError: clearPasskeyError,
  } = usePasskey();

  const [step, setStep] = useState<AuthFlowStep>(initialStep);
  const [mobileNumber, setMobileNumber] = useState<string>('');
  const [devMockOtp, setDevMockOtp] = useState<string | undefined>();
  const [usesInviteCode, setUsesInviteCode] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>();
  const [identifyError, setIdentifyError] = useState<string | null>(null);

  const loading = authLoading || passkeyLoading;
  const activeError = authError || passkeyError || identifyError;

  /** Only paths inside this app are followed. */
  const goTo = (fallback: string) => {
    const next = searchParams.get('next');
    router.push(next && /^\/(?![\/\\])/.test(next) ? next : fallback);
  };

  /** Errors are already shown by the hooks; this keeps the failed action on the same screen. */
  const attempt = async (action: () => Promise<void>) => {
    clearError();
    clearPasskeyError();
    setIdentifyError(null);
    try {
      await action();
    } catch (error) {
      setIdentifyError(errorMessage(error));
    }
  };

  const sendOtp = async (mobile: string) => {
    const res = await requestOtp(mobile);
    setDevMockOtp(res.devMockOtp);
    setUsesInviteCode(Boolean(res.usesInviteCode));
    setCooldownSeconds(res.cooldownSeconds);
    setStep('OTP_INPUT');
  };

  const handleMobileSubmit = (mobile: string) =>
    attempt(async () => {
      setMobileNumber(mobile);
      const account = await AuthApi.identify(mobile);
      if (account.hasPasskey && passkeySupported) setStep('PASSKEY_PROMPT');
      else await sendOtp(mobile);
    });

  const handleOtpVerify = (otp: string) =>
    attempt(async () => {
      const result = await verifyOtp(mobileNumber, otp);
      if (result.nextStep === 'AA_ONBOARDING') router.push('/setup');
      else if (!result.hasPasskey && passkeySupported) setStep('PASSKEY_REGISTER');
      else goTo('/dashboard');
    });

  const handlePasskeyLogin = () =>
    attempt(async () => {
      const { user } = await loginWithPasskey(mobileNumber || undefined);
      setUser(user);
      goTo('/dashboard');
    });

  const handlePasskeyRegister = (deviceName?: string) =>
    attempt(async () => {
      await registerPasskey(deviceName);
      goTo('/dashboard');
    });

  const handleSkipPasskey = () => goTo('/dashboard');

  const handleDemoSignIn = () =>
    attempt(async () => {
      await demoSignIn();
      goTo('/dashboard');
    });

  return (
    <div className="relative min-h-[90svh] flex flex-col justify-center items-center px-4 py-8">
      <AnimatePresence mode="wait" initial={false}>
        {step === 'MOBILE_INPUT' && (
          <motion.div
            key="mobile"
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.2 }}
            className="w-full"
          >
            <MobileNumberForm
              onSubmit={handleMobileSubmit}
              onPasskeyDirectLogin={passkeySupported ? () => setStep('PASSKEY_PROMPT') : undefined}
              onDemoSignIn={handleDemoSignIn}
              hasPasskeySupported={passkeySupported}
              loading={loading}
              error={activeError}
            />
          </motion.div>
        )}

        {step === 'OTP_INPUT' && (
          <motion.div
            key="otp"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.2 }}
            className="w-full"
          >
            <OtpVerification
              mobileNumber={mobileNumber}
              devMockOtp={devMockOtp}
              cooldownSeconds={cooldownSeconds}
              usesInviteCode={usesInviteCode}
              onVerify={handleOtpVerify}
              onResend={() => sendOtp(mobileNumber)}
              onChangeNumber={() => setStep('MOBILE_INPUT')}
              loading={loading}
              error={activeError}
            />
          </motion.div>
        )}

        {step === 'PASSKEY_PROMPT' && (
          <motion.div
            key="passkey_prompt"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.2 }}
            className="w-full"
          >
            <PasskeyLogin
              onAuthenticate={handlePasskeyLogin}
              onFallbackToOtp={async () => {
                if (mobileNumber) await attempt(() => sendOtp(mobileNumber));
                else setStep('MOBILE_INPUT');
              }}
              loading={loading}
              error={activeError}
            />
          </motion.div>
        )}

        {step === 'PASSKEY_REGISTER' && (
          <motion.div
            key="passkey_register"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.2 }}
            className="w-full"
          >
            <PasskeyRegistration
              onRegister={handlePasskeyRegister}
              onSkip={handleSkipPasskey}
              loading={loading}
              error={activeError}
            />
          </motion.div>
        )}

        {step === 'RECOVERY' && (
          <motion.div
            key="recovery"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.2 }}
            className="w-full"
          >
            <RecoveryScreen
              onStartRecovery={() => setStep('MOBILE_INPUT')}
              onCancel={() => setStep('MOBILE_INPUT')}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

