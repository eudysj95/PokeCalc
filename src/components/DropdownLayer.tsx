import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { View, StyleSheet, type ViewProps } from 'react-native';

type LayerChange = (delta: 1 | -1) => void;

const DropdownLayerContext = createContext<LayerChange>(() => {});

function useParentLayer(active: boolean) {
  const notify = useContext(DropdownLayerContext);

  useEffect(() => {
    if (!active) return;
    notify(1);
    return () => notify(-1);
  }, [active, notify]);
}

interface DropdownLayerProps extends ViewProps {
  active?: boolean;
}

export default function DropdownLayer({
  active = false,
  style,
  children,
  ...rest
}: DropdownLayerProps) {
  const parentNotify = useContext(DropdownLayerContext);
  const [activeCount, setActiveCount] = useState(0);

  const notify = useCallback<LayerChange>(
    (delta) => {
      setActiveCount((count) => Math.max(0, count + delta));
      parentNotify(delta);
    },
    [parentNotify],
  );

  useParentLayer(active);

  const raised = active || activeCount > 0;

  return (
    <DropdownLayerContext.Provider value={notify}>
      <View {...rest} style={[style, raised && styles.raised]}>
        {children}
      </View>
    </DropdownLayerContext.Provider>
  );
}

const styles = StyleSheet.create({
  raised: {
    zIndex: 1000,
    elevation: 24,
  },
});
