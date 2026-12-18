/** Newsletter subscribers (DS-56), as the admin API returns them. */
export interface NewsletterSubscriber {
  id: string;
  email: string;
  source: string;
  consentedAt: string;
  createdAt: string;
}

export interface SubscriberPage {
  items: NewsletterSubscriber[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
