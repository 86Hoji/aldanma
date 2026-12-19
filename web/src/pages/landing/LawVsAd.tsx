import { motion } from 'framer-motion';
import { ArrowDown, ArrowDownRight, ArrowLeft, ArrowUp, ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Container } from '@/components/ui/Container';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';
import { LawSheet, type LawSheetCopy } from './artifacts/LawSheet';
import { TelegramPost } from './artifacts/TelegramPost';

interface PostCopy {
  channel: string;
  initials: string;
  subscribers: string;
  date: string;
  lines: string[];
  card: string;
  signature: string;
  views: string;
  time: string;
  reactions: Array<{ emoji: string; count: string }>;
}

/**
 * The core insight, on paper: what the law says about the money (left) against what an agent
 * actually asks for (right). The one light section of the page.
 */
export default function LawVsAd() {
  const { t } = useTranslation();
  const doc = t('landing.law.doc', { returnObjects: true }) as unknown as LawSheetCopy;
  const post = t('landing.law.post', { returnObjects: true }) as unknown as PostCopy;

  return (
    <section
      aria-labelledby="law-title"
      // Less air on top: the numbers band right above already closes the previous block.
      className="relative overflow-hidden border-y border-line bg-paper pt-[calc(var(--space-section)*0.55)] pb-(--space-section) text-paper-ink"
    >
      <Container className="relative grid items-center gap-x-10 gap-y-14 lg:grid-cols-12">
        <motion.figure
          className="lg:col-span-6 xl:col-span-5"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewportOnce}
        >
          <LawSheet copy={doc} className="lg:-rotate-[0.8deg]" />
          <figcaption className="mt-6 text-[0.9375rem] text-paper-muted">
            <a
              href={t('landing.law.source.url')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-paper-ink underline decoration-paper-ink/30 underline-offset-4 hover:decoration-paper-ink"
            >
              {t('landing.law.source.label')}
              <ArrowUpRight aria-hidden size={15} />
            </a>
          </figcaption>
        </motion.figure>

        {/* Below xl the sentence and the post stack beside the sheet; at xl they become columns,
            the post settling at the foot of the sheet so its caption lines up with the law's. */}
        <div className="flex flex-col gap-14 lg:col-span-6 xl:contents">
          <motion.h2
            id="law-title"
            className="text-[clamp(1.625rem,0.95rem+1.35vw,2.25rem)] leading-[1.16] font-semibold tracking-[-0.018em] xl:col-span-3"
            variants={staggerChildren(0.25)}
            initial="hidden"
            whileInView="visible"
            viewport={viewportOnce}
          >
            <motion.span variants={reveal} className="block">
              <ArrowUp aria-hidden className="mb-2 block size-7 lg:hidden" strokeWidth={1.75} />
              <ArrowLeft aria-hidden className="mb-3 hidden size-8 lg:block" strokeWidth={1.75} />
              {t('landing.law.lawLine')}
            </motion.span>
            <motion.span variants={reveal} className="mt-6 block text-paper-muted lg:mt-10">
              {t('landing.law.adLine')}
              <ArrowDown aria-hidden className="mt-2 block size-7 xl:hidden" strokeWidth={1.75} />
              <ArrowDownRight
                aria-hidden
                className="mt-3 ml-auto hidden size-8 xl:block"
                strokeWidth={1.75}
              />
            </motion.span>
          </motion.h2>

          <motion.figure
            className="mx-auto w-full max-w-[25rem] lg:mx-0 xl:col-span-4 xl:max-w-none xl:self-end"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ delay: 0.15 }}
          >
            <TelegramPost
              channel={post.channel}
              initials={post.initials}
              subscribers={post.subscribers}
              date={post.date}
              signature={post.signature}
              views={post.views}
              time={post.time}
              reactions={post.reactions}
            >
              {post.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
              <p className="mt-1 font-mono text-[0.875rem]">{post.card}</p>
            </TelegramPost>
            <figcaption className="mt-4 text-[0.9375rem] text-paper-muted">
              {t('landing.law.postCaption')}
            </figcaption>
          </motion.figure>
        </div>
      </Container>
    </section>
  );
}
