import { redirect } from 'next/navigation';

/** The code is entered on the login page, where the mobile number is known. */
export default function OtpPage() {
  redirect('/login');
}
