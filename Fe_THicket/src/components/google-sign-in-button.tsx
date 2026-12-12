'use client';

import { GoogleLogin, GoogleOAuthProvider, useGoogleOAuth } from '@react-oauth/google';
import { useEffect, useRef, useState } from 'react';

type ButtonProps = { disabled: boolean; submit: (credential: string) => void };
const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();

function GoogleCredentialButton({ disabled, submit, scriptFailed }: ButtonProps & { scriptFailed: boolean }) {
  const { scriptLoadedSuccessfully } = useGoogleOAuth();
  const [credentialFailed, setCredentialFailed] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  if (scriptFailed) return <p className="google-signin-message" role="status">Không tải được Google. Vui lòng tải lại trang hoặc tiếp tục bằng email.</p>;
  if (!scriptLoadedSuccessfully) return <p className="google-signin-message" role="status">Đang tải nút Google…</p>;
  return <>
    <GoogleLogin text="signin_with" theme="outline" ux_mode="popup" width={250} containerProps={{ inert: disabled }}
      onSuccess={({ credential }) => {
        if (!mounted.current || disabled) return;
        if (!credential) { setCredentialFailed(true); return; }
        setCredentialFailed(false);
        submit(credential);
      }}
      onError={() => { if (mounted.current) setCredentialFailed(true); }} />
    {credentialFailed && <p className="google-signin-message" role="status">Google chưa trả về thông tin xác thực. Vui lòng thử lại.</p>}
  </>;
}

export function GoogleSignInButton(props: ButtonProps) {
  const [scriptFailed, setScriptFailed] = useState(false);
  if (!clientId) return null;
  return <div className="google-signin">
    <GoogleOAuthProvider clientId={clientId} locale="vi" onScriptLoadError={() => setScriptFailed(true)}>
      <GoogleCredentialButton {...props} scriptFailed={scriptFailed} />
    </GoogleOAuthProvider>
  </div>;
}
