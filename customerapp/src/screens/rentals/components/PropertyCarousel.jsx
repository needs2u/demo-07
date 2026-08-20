import React, { useRef, useState } from 'react';
import { View, Image, Dimensions, FlatList } from 'react-native';
import { resolveImageUrl } from '../../../api/client';

export default function PropertyCarousel({ images, style }) {
  const [layout, setLayout] = useState(() => ({
    width: Dimensions.get('window').width,
    height: 280,
  }));
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      setActiveIndex(viewableItems[0].index || 0);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  return (
    <View 
      className="relative"
      style={style}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w > 0 && h > 0) {
          setLayout({ width: w, height: h });
        }
      }}
    >
      <FlatList
        ref={flatListRef}
        data={images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        keyExtractor={(_, index) => index.toString()}
        extraData={layout}
        renderItem={({ item }) => (
          <Image
            source={{ uri: resolveImageUrl(item) }}
            style={{ width: layout.width, height: layout.height, backgroundColor: '#ffffff' }}
            resizeMode="contain"
          />
        )}
      />
      <View className="absolute bottom-4 left-0 right-0 flex-row justify-center gap-1.5">
        {images.map((_, index) => (
          <View
            key={index}
            className={`h-2 rounded-full ${
              index === activeIndex
                ? 'bg-white w-6'
                : 'bg-white/50 w-2'
            }`}
          />
        ))}
      </View>
    </View>
  );
}
