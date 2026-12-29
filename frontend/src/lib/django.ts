export const TOKEN_COOKIE = "holdfast_token";

export function djangoUrl(path: string) {
  return `${process.env.DJANGO_URL}/api/${path}`;
}
