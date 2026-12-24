/** Public name in the community: the nickname when there is one. Simulated members are always labelled as such. */
export function displayName(user: {
  firstName: string | null;
  lastName: string | null;
  nickname: string | null;
  isDemo: boolean;
}): string {
  const realName = [user.firstName, user.lastName && `${user.lastName.charAt(0)}.`].filter(Boolean).join(' ');
  const name = user.nickname || realName || 'ONE member';
  return user.isDemo ? `${name} (Demo)` : name;
}
