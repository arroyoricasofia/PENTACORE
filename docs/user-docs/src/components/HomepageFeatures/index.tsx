import type {ReactNode} from 'react';
import clsx from 'clsx';
import Heading from '@theme/Heading';
import styles from './styles.module.css';

type FeatureItem = {
  title: string;
  Svg: React.ComponentType<React.ComponentProps<'svg'>>;
  description: ReactNode;
};

const FeatureList: FeatureItem[] = [
  {
    title: 'E Commerce Platform',
    Svg: require('@site/static/img/e-commerce.svg').default,
    description: (
      <>
       Allow customers to inquire about items and make purchases online, providing a convenient shopping experience.
      </>
    ),
  },
  {
    title: 'Inventory Management',
    Svg: require('@site/static/img/inventory-management.svg').default,
    description: (
      <>
        Streamlined inventory management process to ensure a smooth experience for both customers and staff, allowing for efficient tracking and organization of products.
      </>
    ),
  },
  {
    title: 'Business Process Handling',
    Svg: require('@site/static/img/digitalization.svg').default,
    description: (
      <>
        Streamline and optimize business processes, improving efficiency and productivity while reducing manual effort and errors.
      </>
    ),
  },
];

function Feature({title, Svg, description}: FeatureItem) {
  return (
    <div className={clsx('col col--4')}>
      <div className="text--center">
        <Svg className={styles.featureSvg} role="img" />
      </div>
      <div className="text--center padding-horiz--md">
        <Heading as="h3">{title}</Heading>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function HomepageFeatures(): ReactNode {
  return (
    <section className={styles.features}>
      <div className="container">
        <div className="row">
          {FeatureList.map((props, idx) => (
            <Feature key={idx} {...props} />
          ))}
        </div>
      </div>
    </section>
  );
}
