/**
 * The admin panel keeps its login in its own cookie, so signing in or out of
 * the admin panel never touches the customer's website login (and vice versa).
 */
export const ADMIN_SESSION_COOKIE = { name: "label18-admin-auth" };
