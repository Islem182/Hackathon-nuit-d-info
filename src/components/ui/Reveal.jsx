import { motion, useReducedMotion } from 'framer-motion';

/** Fade/slide content in as it enters the viewport. */
export default function Reveal({ children, delay = 0, y = 32, as = 'div', className, ...rest }) {
  const reduce = useReducedMotion();
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, delay, ease: [0.2, 0.8, 0.2, 1] }}
      {...rest}
    >
      {children}
    </Comp>
  );
}
