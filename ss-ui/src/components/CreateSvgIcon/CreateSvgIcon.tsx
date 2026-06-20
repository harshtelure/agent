import React from 'react';

type bodyFunc<T> = (props: T & React.SVGProps<any>) => React.ReactNode;

const CreateSvgIcon = <T extends {} = any>(
  displayName: string,
  body: React.ReactNode | bodyFunc<T>,
  width: number,
  height: number,
  options: React.SVGAttributes<SVGSVGElement> = {
    fill: 'inherit',
  },
  left?: number,
): React.FunctionComponent<React.SVGProps<any>> => {
  const Icon = (
    {
      children,
      ...props
    },
    ref,
  ) => (
    <svg
      ref={ref}
      className={props.className}
      width={width}
      height={height}
      viewBox={`${left ?? 0} 0 ${width} ${height}`}
      strokeWidth="0"
      xmlns="http://www.w3.org/2000/svg"
      {...options}
      {...props}
    >
      {typeof body === 'function' ? (body as bodyFunc<T>)(props as T & React.SVGProps<any>) : body}
    </svg>
  );

  Icon.displayName = `${displayName}Icon`;
  return React.forwardRef(Icon);
};

export {
  CreateSvgIcon,
};
