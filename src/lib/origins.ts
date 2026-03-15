export const cosmeticDomain = (domain: string) =>
  domain.replace(/^.+\/\/(www\.)?/, "");

export const urlToDomain = (url: string) => new URL(url).hostname;

export const originToDomain = (origin: string) => urlToDomain(origin);

export const urlToOrigin = (url: string) => {
  const t = new URL(url);
  return t.protocol + "//" + t.hostname + "/*";
};

export const domainToOrigins = (domain: string) => [
  urlToOrigin("http://" + domain),
  urlToOrigin("https://" + domain),
];

export const urlMatchesDomain = (url: string, domain: string) =>
  urlToDomain(url) === domain;
