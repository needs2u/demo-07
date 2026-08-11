import React, { useRef, useState } from 'react';
import { View, Image, Dimensions, FlatList } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function PropertyCarousel({ images }) {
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
    <View className="relative">
      <FlatList
        ref={flatListRef}
        data={images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({ item }) => (
          <Image
            source={{ uri: item }}
            style={{ width: SCREEN_WIDTH, height: 280 }}
            resizeMode="cover"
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
